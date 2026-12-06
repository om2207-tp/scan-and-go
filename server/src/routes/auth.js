import { Router } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Otp } from '../models/Otp.js';
import { requireCustomer } from '../middleware/auth.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { duplicateField } from '../middleware/error.js';

const router = Router();

function customerToken(user) {
  return jwt.sign(
    { role: 'customer', userId: String(user._id), name: user.name, phone: user.phone },
    config.jwtSecret,
    { expiresIn: '30d' }
  );
}

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '').slice(-10);
}

router.post('/register', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const phone = normalizePhone(req.body?.phone);
  const password = String(req.body?.password || '');

  if (name.length < 2) return res.status(400).json({ message: 'Please enter your name' });
  if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number' });
  if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

  try {
    const user = await User.create({
      name,
      phone,
      passwordHash: await hashPassword(password),
    });
    res.status(201).json({ token: customerToken(user), user: user.toPublic() });
  } catch (err) {
    if (err?.code === 11000 && duplicateField(err) === 'phone') {
      return res.status(409).json({ message: 'This mobile number already has an account. Log in instead.' });
    }
    throw err;
  }
});

router.post('/login', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const password = String(req.body?.password || '');

  const user = await User.findOne({ phone });
  const ok = user && (await verifyPassword(password, user.passwordHash));
  if (!ok) return res.status(401).json({ message: 'Wrong mobile number or password' });

  res.json({ token: customerToken(user), user: user.toPublic() });
});

router.get('/me', requireCustomer, async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) return res.status(401).json({ message: 'Please log in again' });
  res.json(user.toPublic());
});

async function sendSmsOtp(phone, code) {
  if (config.twilioSid && config.twilioToken && config.twilioFrom) {
    const body = new URLSearchParams({
      To: `+91${phone}`,
      From: config.twilioFrom,
      Body: `Your ${config.storeName} Scan & Go OTP is ${code}. Valid for 5 minutes.`,
    });
    const authHeader = Buffer.from(`${config.twilioSid}:${config.twilioToken}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${config.twilioSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    if (!res.ok) throw new Error('Failed to send OTP via SMS');
    return true;
  }

  if (config.fast2smsKey) {
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: config.fast2smsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',
        message: `Your ${config.storeName} Scan & Go OTP is ${code}. Valid for 5 minutes.`,
        numbers: phone,
      }),
    });
    if (!res.ok) throw new Error('Failed to send OTP via SMS');
    return true;
  }

  return false;
}

router.post('/request-otp', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!/^\d{10}$/.test(phone)) {
    return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number' });
  }

  const code = String(crypto.randomInt(100000, 999999));
  const sent = await sendSmsOtp(phone, code);
  await Otp.findOneAndUpdate(
    { phone },
    { code, expiresAt: new Date(Date.now() + 5 * 60 * 1000) },
    { upsert: true }
  );

  if (!sent) {
    console.log(`📱 OTP for +91 ${phone}: ${code}`);
    return res.json({
      message: `OTP for +91 ${phone}: ${code} (Add TWILIO_* or FAST2SMS_API_KEY in server/.env for live SMS)`,
      otp: code,
    });
  }

  res.json({ message: `OTP sent via SMS to +91 ${phone}` });
});

router.post('/verify-otp', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const otp = String(req.body?.otp || '').trim();
  const entry = await Otp.findOne({ phone });
  if (!entry || entry.expiresAt < new Date() || entry.code !== otp) {
    return res.status(401).json({ message: 'Invalid or expired OTP' });
  }

  let user = await User.findOne({ phone });
  if (!user) {
    user = await User.create({
      name: `Customer ${phone.slice(-4)}`,
      phone,
      passwordHash: await hashPassword(crypto.randomBytes(16).toString('hex')),
    });
  }

  await Otp.deleteOne({ phone });
  res.json({ token: customerToken(user), user: user.toPublic() });
});

router.post('/reset-password', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const otp = String(req.body?.otp || '').trim();
  const newPassword = String(req.body?.newPassword || '');

  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }
  const entry = await Otp.findOne({ phone });
  if (!entry || entry.expiresAt < new Date() || entry.code !== otp) {
    return res.status(401).json({ message: 'Invalid or expired OTP' });
  }

  const user = await User.findOne({ phone });
  if (!user) return res.status(404).json({ message: 'Account not found' });

  user.passwordHash = await hashPassword(newPassword);
  await user.save();
  await Otp.deleteOne({ phone });

  res.json({ token: customerToken(user), user: user.toPublic() });
});

router.get('/cart', requireCustomer, async (req, res) => {
  const user = await User.findById(req.user.userId).lean();
  if (!user) return res.status(401).json({ message: 'Please log in again' });
  const saved = Array.isArray(user.cart) ? user.cart : [];
  if (saved.length === 0) return res.json([]);

  const products = await Product.find({ barcode: { $in: saved.map((c) => c.barcode) }, isActive: true }).lean();
  const byBarcode = new Map(products.map((p) => [p.barcode, p]));
  const items = saved
    .map((c) => (byBarcode.has(c.barcode) ? { product: byBarcode.get(c.barcode), qty: c.qty } : null))
    .filter(Boolean);
  res.json(items);
});

router.put('/cart', requireCustomer, async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const clean = items
    .map((i) => ({
      barcode: String(i?.barcode || '').trim(),
      qty: Math.max(1, Math.min(99, Number(i?.qty) || 1)),
    }))
    .filter((i) => i.barcode)
    .slice(0, 100);

  await User.updateOne({ _id: req.user.userId }, { $set: { cart: clean } });
  res.json({ ok: true });
});

export default router;
