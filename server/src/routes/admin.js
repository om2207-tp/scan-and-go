import { Router } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { config } from '../config.js';
import { requireAdmin } from '../middleware/auth.js';
import { Order, ORDER_STATUS } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { SecurityAlert } from '../models/SecurityAlert.js';
import { StoreConfig } from '../models/StoreConfig.js';
import { Staff } from '../models/Staff.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { emitOrderUpdate } from '../utils/orderEvents.js';

const router = Router();

// Constant-time string compare (avoids timing attacks on the password)
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

router.post('/login', async (req, res) => {
  const { username = '', password = '' } = req.body || {};
  const cleanUser = String(username).trim().toLowerCase();
  const rootOk = safeEqual(username, config.adminUsername) & safeEqual(password, config.adminPassword);

  if (rootOk) {
    const token = jwt.sign({ role: 'admin', staffRole: 'MANAGER', username }, config.jwtSecret, { expiresIn: '24h' });
    return res.json({ token, username, staffRole: 'MANAGER' });
  }

  const staff = await Staff.findOne({ username: cleanUser });
  const staffOk = staff && (await verifyPassword(password, staff.passwordHash));
  if (!staffOk) return res.status(401).json({ message: 'Wrong username or password' });

  const expiresIn = staff.role === 'KIOSK' ? '365d' : '24h';
  const token = jwt.sign({ role: 'admin', staffRole: staff.role, username: staff.username }, config.jwtSecret, { expiresIn });
  res.json({ token, username: staff.username, staffRole: staff.role });
});

router.use(requireAdmin);

router.get('/customers', async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).limit(200).lean();
  const phones = users.map((u) => u.phone);
  const orderCounts = await Order.aggregate([
    { $match: { 'customer.phone': { $in: phones } } },
    { $group: { _id: '$customer.phone', orders: { $sum: 1 } } },
  ]);
  const countByPhone = new Map(orderCounts.map((row) => [row._id, row.orders]));

  res.json(
    users.map((u) => ({
      id: u._id,
      name: u.name,
      phone: u.phone,
      createdAt: u.createdAt,
      orderCount: countByPhone.get(u.phone) || 0,
    }))
  );
});

router.get('/stats', async (req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date(startOfDay);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [todaysOrders, pendingPayments, awaitingExit, productCount, lowStock, weekOrders, statusAgg, topAgg] =
    await Promise.all([
      Order.find({
        status: { $in: [ORDER_STATUS.PAID, ORDER_STATUS.COMPLETED] },
        'payment.paidAt': { $gte: startOfDay },
      }).select('totals itemCount'),
      Order.countDocuments({ status: ORDER_STATUS.PENDING_PAYMENT }),
      Order.countDocuments({ status: ORDER_STATUS.PAID }),
      Product.countDocuments(),
      Product.find({ isActive: true, stock: { $lte: 5 } }).select('barcode name stock unit').sort({ stock: 1 }).limit(20),
      Order.find({
        status: { $in: [ORDER_STATUS.PAID, ORDER_STATUS.COMPLETED] },
        'payment.paidAt': { $gte: sevenDaysAgo },
      }).select('totals payment.paidAt'),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { status: { $in: [ORDER_STATUS.PAID, ORDER_STATUS.COMPLETED] } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.name',
            qty: { $sum: '$items.qty' },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        { $sort: { qty: -1 } },
        { $limit: 5 },
      ]),
    ]);

  const salesToday = todaysOrders.reduce((sum, o) => sum + (o.totals?.grandTotal || 0), 0);
  const itemsSoldToday = todaysOrders.reduce((sum, o) => sum + (o.itemCount || 0), 0);

  const dayMap = new Map();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, {
      date: key,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      sales: 0,
      orders: 0,
    });
  }
  for (const o of weekOrders) {
    const key = new Date(o.payment?.paidAt || o.createdAt).toISOString().slice(0, 10);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.sales = Math.round((bucket.sales + (o.totals?.grandTotal || 0)) * 100) / 100;
      bucket.orders += 1;
    }
  }

  const statusBreakdown = Object.fromEntries(statusAgg.map((r) => [r._id, r.count]));
  const topProducts = topAgg.map((r) => ({
    name: r._id || 'Item',
    qty: r.qty,
    revenue: Math.round((r.revenue || 0) * 100) / 100,
  }));

  res.json({
    salesToday: Math.round(salesToday * 100) / 100,
    ordersToday: todaysOrders.length,
    itemsSoldToday,
    pendingPayments,
    awaitingExit,
    productCount,
    lowStock,
    dailySales: Array.from(dayMap.values()),
    statusBreakdown,
    topProducts,
  });
});

router.get('/orders', async (req, res) => {
  const { status, q } = req.query;
  const filter = {};
  if (status && Object.values(ORDER_STATUS).includes(status)) filter.status = status;
  if (q) {
    const term = String(q).trim();
    filter.$or = [{ orderNo: term.toUpperCase() }, { 'customer.phone': term }, { 'payment.transactionId': term.toUpperCase() }];
  }
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json(orders);
});

// Exit gate: look up an exit pass by its code
router.get('/orders/code/:code', async (req, res) => {
  const code = String(req.params.code).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const order = await Order.findOne({ orderNo: code });
  if (!order) return res.status(404).json({ message: `No order found with code ${code}` });
  res.json(order);
});

// Exit gate: mark the exit pass as used
router.post('/orders/:id/exit', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order id' });

  const updated = await Order.findOneAndUpdate(
    { _id: req.params.id, status: ORDER_STATUS.PAID },
    { $set: { status: ORDER_STATUS.COMPLETED, exitVerifiedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (updated) {
    emitOrderUpdate(updated.toObject({ versionKey: false }));
    return res.json(updated);
  }

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.status === ORDER_STATUS.COMPLETED) {
    return res.status(409).json({ message: 'This exit pass was already used', order });
  }
  return res.status(400).json({ message: `Order is ${order.status.replace('_', ' ').toLowerCase()} — not paid`, order });
});

/* ---------- Unmanned Auto-Gate & Anti-Theft Security ---------- */

router.post('/gate/auto-verify', async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const measuredWeightGrams = req.body?.measuredWeightGrams != null ? Number(req.body.measuredWeightGrams) : null;

  if (!code) return res.status(400).json({ decision: 'STOP', message: 'Scan an exit pass code' });

  const order = await Order.findOne({ orderNo: code });
  if (!order) {
    await SecurityAlert.create({
      type: 'INVALID_PASS',
      severity: 'HIGH',
      orderNo: code,
      message: `Unrecognized exit pass "${code}" scanned at unmanned gate.`,
    });
    return res.status(404).json({
      decision: 'STOP',
      alarm: true,
      reason: 'INVALID_PASS',
      message: `Gate locked: Pass "${code}" not found.`,
    });
  }

  if (order.status === ORDER_STATUS.PENDING_PAYMENT || order.status === ORDER_STATUS.CANCELLED) {
    await SecurityAlert.create({
      type: 'UNPAID_EXIT_ATTEMPT',
      severity: 'CRITICAL',
      orderNo: order.orderNo,
      message: `Customer attempted exit with ${order.status.toLowerCase().replace('_', ' ')} order (${order.itemCount} items).`,
    });
    return res.status(402).json({
      decision: 'STOP',
      alarm: true,
      reason: 'UNPAID_ORDER',
      message: 'Gate locked: Payment not completed for this order!',
      order,
    });
  }

  if (order.status === ORDER_STATUS.COMPLETED) {
    await SecurityAlert.create({
      type: 'DUPLICATE_PASS',
      severity: 'HIGH',
      orderNo: order.orderNo,
      message: `Already-used exit pass ${order.orderNo} scanned again at gate.`,
    });
    return res.status(409).json({
      decision: 'STOP',
      alarm: true,
      reason: 'DUPLICATE_PASS',
      message: 'Gate locked: Exit pass already used.',
      order,
    });
  }

  // Weight scale verification (15% tolerance, minimum 50g allowance)
  const expected = order.expectedWeightGrams || order.itemCount * 250;
  if (measuredWeightGrams != null && Number.isFinite(measuredWeightGrams) && measuredWeightGrams > 0) {
    const tolerance = Math.max(50, expected * 0.15);
    if (measuredWeightGrams > expected + tolerance) {
      await SecurityAlert.create({
        type: 'WEIGHT_MISMATCH',
        severity: 'CRITICAL',
        orderNo: order.orderNo,
        expectedWeightGrams: expected,
        measuredWeightGrams,
        message: `Bag weight ${measuredWeightGrams}g exceeds paid items weight ${expected}g — possible unpaid item in bag.`,
      });
      return res.status(403).json({
        decision: 'STOP',
        alarm: true,
        reason: 'WEIGHT_MISMATCH',
        message: `Gate locked: Bag scale detected extra unpaid item (${measuredWeightGrams}g vs expected ${expected}g).`,
        order,
      });
    }
  }

  const completed = await Order.findOneAndUpdate(
    { _id: order._id, status: ORDER_STATUS.PAID },
    { $set: { status: ORDER_STATUS.COMPLETED, exitVerifiedAt: new Date() } },
    { returnDocument: 'after' }
  );

  const finalOrder = completed || order;
  emitOrderUpdate(finalOrder.toObject({ versionKey: false }));

  const dbCfg = await StoreConfig.findOne({ key: 'default' }).lean().catch(() => null);
  if (dbCfg?.gateWebhookUrl) {
    fetch(dbCfg.gateWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'GO', orderNo: finalOrder.orderNo }),
      signal: AbortSignal.timeout(2500),
    }).catch(() => {});
  }

  res.json({
    decision: 'GO',
    alarm: false,
    message: 'Payment & weight verified. Turnstile unlocked for 5 seconds.',
    order: finalOrder,
  });
});

router.get('/security', async (req, res) => {
  const [alerts, activeAlerts, blockedToday, verifiedToday] = await Promise.all([
    SecurityAlert.find().sort({ createdAt: -1 }).limit(100),
    SecurityAlert.countDocuments({ resolved: false }),
    SecurityAlert.countDocuments({
      createdAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
    }),
    Order.countDocuments({
      status: ORDER_STATUS.COMPLETED,
      exitVerifiedAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
    }),
  ]);
  res.json({ alerts, activeAlerts, blockedToday, verifiedToday });
});

router.post('/security/eas-trigger', async (req, res) => {
  const { label = 'Unpaid item detected at EAS/RFID exit antenna' } = req.body || {};
  const alert = await SecurityAlert.create({
    type: 'EAS_TAG_TRIGGERED',
    severity: 'CRITICAL',
    message: String(label).trim().slice(0, 200),
  });
  res.status(201).json(alert);
});

router.patch('/security/:id/resolve', async (req, res) => {
  const alert = await SecurityAlert.findByIdAndUpdate(
    req.params.id,
    { $set: { resolved: true, resolvedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!alert) return res.status(404).json({ message: 'Alert not found' });
  res.json(alert);
});

/* ---------- Store Settings & Multi-Staff Accounts ---------- */

router.get('/settings', async (req, res) => {
  const dbCfg = await StoreConfig.findOne({ key: 'default' }).lean();
  res.json({
    storeName: dbCfg?.storeName || config.storeName,
    merchantUpiId: dbCfg?.merchantUpiId || config.merchantUpiId,
    showSamples: dbCfg?.showSamples ?? config.showSamples,
    gateWebhookUrl: dbCfg?.gateWebhookUrl || '',
  });
});

router.put('/settings', async (req, res) => {
  const { storeName, merchantUpiId, showSamples, gateWebhookUrl } = req.body || {};
  const updated = await StoreConfig.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        storeName: String(storeName || config.storeName).trim().slice(0, 60),
        merchantUpiId: String(merchantUpiId || config.merchantUpiId).trim().slice(0, 80),
        showSamples: Boolean(showSamples),
        gateWebhookUrl: String(gateWebhookUrl || '').trim().slice(0, 300),
      },
    },
    { upsert: true, returnDocument: 'after' }
  );
  res.json(updated);
});

router.get('/staff', async (req, res) => {
  const list = await Staff.find().select('username role createdAt').sort({ createdAt: -1 }).lean();
  res.json(list);
});

router.post('/staff', async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'KIOSK' ? 'KIOSK' : 'MANAGER';
  if (username.length < 3) return res.status(400).json({ message: 'Username must be at least 3 characters' });
  if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

  const exists = await Staff.findOne({ username });
  if (exists) return res.status(409).json({ message: `Staff "${username}" already exists` });

  const created = await Staff.create({
    username,
    passwordHash: await hashPassword(password),
    role,
  });
  res.status(201).json({ _id: created._id, username: created.username, role: created.role, createdAt: created.createdAt });
});

router.delete('/staff/:id', async (req, res) => {
  const deleted = await Staff.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ message: 'Staff account not found' });
  res.json({ ok: true });
});

export default router;
