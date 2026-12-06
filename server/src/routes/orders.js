import { Router } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { config } from '../config.js';
import { Product } from '../models/Product.js';
import { Order, ORDER_STATUS } from '../models/Order.js';
import { Coupon } from '../models/Coupon.js';
import { computeCouponDiscount } from './coupons.js';
import { buildBill, generateOrderNo } from '../utils/billing.js';
import { emitOrderUpdate, orderEvents } from '../utils/orderEvents.js';
import { duplicateField } from '../middleware/error.js';
import { optionalCustomer, requireCustomer } from '../middleware/auth.js';

const router = Router();

const toClient = (order) => order.toObject({ versionKey: false });

async function findOrder(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  return Order.findById(id);
}

// Create an order from the cart
router.post('/', optionalCustomer, async (req, res) => {
  const { items, customer = {}, couponCode } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Your cart is empty' });
  }
  if (items.length > 100) {
    return res.status(400).json({ message: 'Too many different items in one order (max 100)' });
  }

  const name = String(req.user?.name || customer.name || '').trim();
  const phone = String(req.user?.phone || customer.phone || '').replace(/\D/g, '').slice(-10);
  if (name.length < 2) return res.status(400).json({ message: 'Please enter your name' });
  if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number' });

  // Merge duplicate barcodes and validate quantities
  const wanted = new Map();
  for (const item of items) {
    const barcode = String(item?.barcode || '').trim();
    const qty = Number(item?.qty);
    if (!barcode || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return res.status(400).json({ message: 'Each item needs a barcode and a quantity between 1 and 99' });
    }
    wanted.set(barcode, (wanted.get(barcode) || 0) + qty);
  }

  // Always use prices from the database, never from the browser
  const products = await Product.find({ barcode: { $in: [...wanted.keys()] }, isActive: true });
  const byBarcode = new Map(products.map((p) => [p.barcode, p]));

  const missing = [...wanted.keys()].filter((b) => !byBarcode.has(b));
  if (missing.length) {
    return res.status(400).json({ message: `These items are no longer available: ${missing.join(', ')}`, missing });
  }

  const lines = [];
  for (const [barcode, qty] of wanted) {
    const product = byBarcode.get(barcode);
    if (qty > product.stock) {
      return res.status(400).json({
        message: product.stock > 0 ? `Only ${product.stock} left of ${product.name}` : `${product.name} is out of stock`,
        barcode,
      });
    }
    lines.push({ product, qty });
  }

  const bill = buildBill(lines);

  let appliedCoupon;
  if (couponCode) {
    const code = String(couponCode).trim().toUpperCase();
    const coupon = await Coupon.findOne({ code, isActive: true });
    if (!coupon) {
      return res.status(400).json({ message: `Coupon "${code}" is invalid or expired` });
    }
    const discountAmount = computeCouponDiscount(coupon, bill.totals.grandTotal);
    bill.totals.couponDiscount = discountAmount;
    bill.totals.grandTotal = Math.max(0, Math.round((bill.totals.grandTotal - discountAmount) * 100) / 100);
    appliedCoupon = { code: coupon.code, discountAmount };
  }

  // Retry in the (very unlikely) case of a duplicate order code
  let order;
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    try {
      order = await Order.create({
        ...bill,
        ...(appliedCoupon ? { coupon: appliedCoupon } : {}),
        orderNo: generateOrderNo(),
        customer: { name, phone },
      });
    } catch (err) {
      if (err?.code !== 11000 || duplicateField(err) !== 'orderNo') throw err;
    }
  }

  res.status(201).json(toClient(order));
});

router.get('/mine', requireCustomer, async (req, res) => {
  const orders = await Order.find({ 'customer.phone': req.user.phone }).sort({ createdAt: -1 }).limit(100);
  res.json(orders.map(toClient));
});

// Get one order (payment page / exit pass)
router.get('/:id', async (req, res) => {
  const order = await findOrder(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(toClient(order));
});

// Real-time Server-Sent Events stream for instant exit pass updates
router.get('/:id/events', async (req, res) => {
  const order = await findOrder(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const eventName = `order:${String(order._id)}`;
  const onUpdate = (updated) => {
    res.write(`data: ${JSON.stringify(updated)}\n\n`);
  };
  orderEvents.on(eventName, onUpdate);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(heartbeat);
    orderEvents.off(eventName, onUpdate);
  });
});

// Create a Razorpay order when Razorpay credentials are configured
router.post('/:id/create-payment', async (req, res) => {
  if (!config.razorpayKeyId || !config.razorpayKeySecret) {
    return res.status(503).json({ message: 'Razorpay is not configured. Use UPI UTR verification instead.' });
  }
  const order = await findOrder(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
    return res.status(409).json({ message: `This order is already ${order.status.toLowerCase().replace('_', ' ')}` });
  }

  const authHeader = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(order.totals.grandTotal * 100),
      currency: 'INR',
      receipt: order.orderNo,
    }),
  });
  const rzpOrder = await rzpRes.json().catch(() => ({}));
  if (!rzpRes.ok) return res.status(502).json({ message: rzpOrder.error?.description || 'Failed to create payment order' });

  res.json({ razorpayOrderId: rzpOrder.id, amount: rzpOrder.amount, currency: rzpOrder.currency, keyId: config.razorpayKeyId });
});

// Verify payment via Razorpay signature OR UPI UTR reference number
router.post('/:id/pay', async (req, res) => {
  const order = await findOrder(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
    return res.status(409).json({ message: `This order is already ${order.status.toLowerCase().replace('_', ' ')}` });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, transactionId } = req.body || {};
  let paymentMethod = 'UPI';
  let verifiedTxnId = '';

  if (razorpay_order_id && razorpay_payment_id && razorpay_signature) {
    if (!config.razorpayKeySecret) {
      return res.status(503).json({ message: 'Razorpay secret is not configured' });
    }
    const expected = crypto
      .createHmac('sha256', config.razorpayKeySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    if (expected !== razorpay_signature) {
      return res.status(400).json({ message: 'Invalid payment signature' });
    }
    paymentMethod = 'Razorpay';
    verifiedTxnId = String(razorpay_payment_id).trim();
  } else {
    const cleanUtr = String(transactionId || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanUtr.length < 8) {
      return res.status(400).json({ message: 'Enter a valid UPI UTR / Transaction ID (at least 8 characters)' });
    }
    verifiedTxnId = cleanUtr;
  }

  // Only move PENDING -> PAID once, even if the button is clicked twice
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, status: ORDER_STATUS.PENDING_PAYMENT },
    {
      $set: {
        status: ORDER_STATUS.PAID,
        'payment.method': paymentMethod,
        'payment.transactionId': verifiedTxnId,
        'payment.paidAt': new Date(),
      },
    },
    { returnDocument: 'after' }
  );
  if (!paid) return res.status(409).json({ message: 'This order was already paid' });

  // Reduce stock. The customer already has the items in hand, so if the
  // stock count is lower than what was sold we just set it to 0.
  await Promise.all(
    paid.items.map(async (item) => {
      const result = await Product.updateOne(
        { _id: item.product, stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty } }
      );
      if (result.matchedCount === 0) await Product.updateOne({ _id: item.product }, { $set: { stock: 0 } });
    })
  );

  emitOrderUpdate(toClient(paid));
  res.json(toClient(paid));
});

// Cancel an unpaid order
router.post('/:id/cancel', async (req, res) => {
  const order = await findOrder(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  const cancelled = await Order.findOneAndUpdate(
    { _id: order._id, status: ORDER_STATUS.PENDING_PAYMENT },
    { $set: { status: ORDER_STATUS.CANCELLED, cancelledAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!cancelled) return res.status(409).json({ message: 'Only unpaid orders can be cancelled' });
  res.json(toClient(cancelled));
});

// Self-service refund for a paid order before exit gate verification
router.post('/:id/refund', async (req, res) => {
  const order = await findOrder(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  const refunded = await Order.findOneAndUpdate(
    { _id: order._id, status: ORDER_STATUS.PAID },
    { $set: { status: ORDER_STATUS.CANCELLED, cancelledAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!refunded) {
    return res.status(409).json({ message: 'Only paid orders that have not exited can be refunded' });
  }

  await Promise.all(
    refunded.items.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { stock: item.qty } })
    )
  );

  emitOrderUpdate(toClient(refunded));
  res.json(toClient(refunded));
});

export default router;
