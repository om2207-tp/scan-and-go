import { Router } from 'express';
import { Product } from '../models/Product.js';
import { requireAdmin } from '../middleware/auth.js';
import { config } from '../config.js';
import { lookupExternalBarcode } from '../utils/barcodeLookup.js';

const router = Router();

const EDITABLE_FIELDS = ['barcode', 'name', 'brand', 'category', 'unit', 'description', 'price', 'mrp', 'gstRate', 'stock', 'isActive'];

function pickFields(body = {}) {
  const data = {};
  for (const key of EDITABLE_FIELDS) {
    if (body[key] !== undefined) data[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
  }
  if (data.mrp === '' || data.mrp === null) data.mrp = undefined;
  return data;
}

function checkMrp(data) {
  if (data.mrp != null && data.price != null && Number(data.mrp) < Number(data.price)) {
    const err = new Error('MRP cannot be less than the selling price');
    err.status = 400;
    err.expose = true;
    throw err;
  }
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ---------- Public (customer) ---------- */

// Look up a product by its barcode number (local store DB first, then real-world barcode APIs)
router.get('/barcode/:barcode', async (req, res) => {
  const barcode = String(req.params.barcode).replace(/\s/g, '');
  if (!/^\d{6,14}$/.test(barcode)) {
    return res.status(400).json({ message: 'Barcode should be 6 to 14 digits (numbers only)' });
  }
  const existing = await Product.findOne({ barcode });
  if (existing) {
    if (!existing.isActive) return res.status(404).json({ message: `No product found for barcode ${barcode}` });
    if (existing.priceSource === 'estimated' && existing.source !== 'store') {
      const refreshed = await lookupExternalBarcode(barcode);
      if (refreshed && refreshed.priceSource === 'real') {
        existing.set({ price: refreshed.price, mrp: refreshed.mrp, priceSource: 'real', imageUrl: refreshed.imageUrl || existing.imageUrl });
        await existing.save();
      }
    }
    return res.json(existing);
  }

  const external = await lookupExternalBarcode(barcode);
  if (!external) {
    return res.status(404).json({ message: `No product found for barcode ${barcode}` });
  }

  const saved = await Product.findOneAndUpdate(
    { barcode },
    { $setOnInsert: external },
    { upsert: true, returnDocument: 'after' }
  );
  res.json(saved);
});

// A few barcodes to try (handy when testing on a laptop)
router.get('/samples', async (req, res) => {
  if (!config.showSamples) return res.json([]);
  const products = await Product.find({ isActive: true, stock: { $gt: 0 } })
    .select('barcode name unit')
    .sort({ name: 1 })
    .limit(8);
  res.json(products);
});

// Public catalog search for shoppers
router.get('/search', async (req, res) => {
  const { q, category } = req.query;
  const filter = { isActive: true };
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [{ name: rx }, { brand: rx }, { barcode: rx }, { category: rx }];
  }
  if (category && category !== 'All') filter.category = category;
  const products = await Product.find(filter).sort({ name: 1 }).limit(40);
  res.json(products);
});

/* ---------- Admin ---------- */

router.get('/', requireAdmin, async (req, res) => {
  const { q, category } = req.query;
  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [{ name: rx }, { brand: rx }, { barcode: rx }, { category: rx }];
  }
  if (category) filter.category = category;
  const products = await Product.find(filter).sort({ updatedAt: -1 }).limit(500);
  res.json(products);
});

async function ensureBarcodeFree(barcode, exceptId) {
  if (!barcode) return;
  const taken = await Product.findOne({ barcode, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }).select('name');
  if (taken) {
    const err = new Error(`Barcode ${barcode} is already used by "${taken.name}"`);
    err.status = 409;
    err.expose = true;
    throw err;
  }
}

router.post('/', requireAdmin, async (req, res) => {
  const data = pickFields(req.body);
  checkMrp(data);
  await ensureBarcodeFree(data.barcode);
  const product = await Product.create(data);
  res.status(201).json(product);
});

router.post('/bulk', requireAdmin, async (req, res) => {
  const rows = Array.isArray(req.body?.products) ? req.body.products : [];
  if (rows.length === 0) return res.status(400).json({ message: 'No products provided' });
  if (rows.length > 500) return res.status(400).json({ message: 'Maximum 500 products per bulk import' });

  let imported = 0;
  for (const row of rows) {
    const data = pickFields(row);
    if (!/^\d{6,14}$/.test(String(data.barcode || '')) || !data.name || data.price == null) continue;
    await Product.findOneAndUpdate(
      { barcode: data.barcode },
      { $set: { ...data, source: 'store', priceSource: 'store' } },
      { upsert: true }
    );
    imported += 1;
  }
  res.json({ imported });
});

router.put('/:id', requireAdmin, async (req, res) => {
  const data = pickFields(req.body);
  const existing = await Product.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Product not found' });

  const clearingMrp = req.body.mrp === '' || req.body.mrp === null;
  checkMrp({ price: data.price ?? existing.price, mrp: clearingMrp ? null : data.mrp ?? existing.mrp });
  if (data.barcode && data.barcode !== existing.barcode) await ensureBarcodeFree(data.barcode, existing._id);
  existing.set(data);
  if (clearingMrp) existing.mrp = undefined;
  await existing.save();
  res.json(existing);
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Product deleted', id: product._id });
});

export default router;
