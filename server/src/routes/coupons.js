import { Router } from 'express';
import { Coupon } from '../models/Coupon.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

export function computeCouponDiscount(coupon, subtotalRupees) {
  const subtotalPaise = Math.round(Number(subtotalRupees || 0) * 100);
  const minPaise = Math.round(Number(coupon.minOrderAmount || 0) * 100);
  if (subtotalPaise < minPaise) {
    const err = new Error(`Minimum order of ₹${coupon.minOrderAmount} required for ${coupon.code}`);
    err.status = 400;
    err.expose = true;
    throw err;
  }

  let discountPaise = 0;
  if (coupon.discountType === 'PERCENT') {
    discountPaise = Math.round((subtotalPaise * Number(coupon.discountValue)) / 100);
    if (coupon.maxDiscount != null) {
      discountPaise = Math.min(discountPaise, Math.round(Number(coupon.maxDiscount) * 100));
    }
  } else {
    discountPaise = Math.round(Number(coupon.discountValue) * 100);
  }

  discountPaise = Math.max(0, Math.min(discountPaise, subtotalPaise));
  return Math.round(discountPaise) / 100;
}

/* ---------- Public (customer) ---------- */

router.get('/active', async (req, res) => {
  const coupons = await Coupon.find({ isActive: true })
    .select('code description discountType discountValue minOrderAmount maxDiscount')
    .sort({ createdAt: -1 })
    .limit(20);
  res.json(coupons);
});

router.post('/validate', async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal || 0);
  if (!code) return res.status(400).json({ message: 'Enter a coupon code' });

  const coupon = await Coupon.findOne({ code, isActive: true });
  if (!coupon) return res.status(404).json({ message: `Coupon "${code}" is invalid or expired` });

  const discountAmount = computeCouponDiscount(coupon, subtotal);
  res.json({
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscount: coupon.maxDiscount,
    },
    discountAmount,
    finalTotal: Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100),
  });
});

/* ---------- Admin ---------- */

router.get('/', requireAdmin, async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 });
  res.json(coupons);
});

router.post('/', requireAdmin, async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3) {
    return res.status(400).json({ message: 'Coupon code must be at least 3 alphanumeric characters' });
  }

  const discountType = req.body?.discountType === 'FLAT' ? 'FLAT' : 'PERCENT';
  const discountValue = Number(req.body?.discountValue);
  if (!Number.isFinite(discountValue) || discountValue < 1) {
    return res.status(400).json({ message: 'Discount value must be at least 1' });
  }
  if (discountType === 'PERCENT' && discountValue > 90) {
    return res.status(400).json({ message: 'Percentage discount cannot exceed 90%' });
  }

  const minOrderAmount = Math.max(0, Number(req.body?.minOrderAmount) || 0);
  const maxDiscountRaw = req.body?.maxDiscount;
  const maxDiscount = maxDiscountRaw === '' || maxDiscountRaw == null ? undefined : Number(maxDiscountRaw);
  if (maxDiscount !== undefined && (!Number.isFinite(maxDiscount) || maxDiscount < 1)) {
    return res.status(400).json({ message: 'Max discount must be at least 1' });
  }

  const existing = await Coupon.findOne({ code });
  if (existing) return res.status(409).json({ message: `Coupon "${code}" already exists` });

  const coupon = await Coupon.create({
    code,
    description: String(req.body?.description || '').trim(),
    discountType,
    discountValue,
    minOrderAmount,
    maxDiscount: discountType === 'PERCENT' ? maxDiscount : undefined,
    isActive: req.body?.isActive !== false,
  });

  res.status(201).json(coupon);
});

router.patch('/:id/toggle', requireAdmin, async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
  coupon.isActive = !coupon.isActive;
  await coupon.save();
  res.json(coupon);
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
  res.json({ message: 'Coupon deleted', id: coupon._id });
});

export default router;
