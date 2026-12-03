import { useState } from 'react';
import { api } from '../../api.js';

// GST slabs in use since September 2025 (any rate 0-40 is accepted by the API)
const GST_RATES = [0, 5, 18, 40];

const EMPTY = {
  barcode: '',
  name: '',
  brand: '',
  category: '',
  unit: '',
  price: '',
  mrp: '',
  gstRate: '0',
  stock: '0',
  description: '',
  isActive: true,
};

function toForm(p) {
  return {
    ...EMPTY,
    ...p,
    price: String(p.price ?? ''),
    mrp: p.mrp != null ? String(p.mrp) : '',
    gstRate: String(p.gstRate ?? 0),
    stock: String(p.stock ?? 0),
  };
}

export default function ProductForm({ product, categories, onSaved, onCancel }) {
  const [form, setForm] = useState(() => (product ? toForm(product) : EMPTY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const gstOptions = GST_RATES.includes(Number(form.gstRate)) ? GST_RATES : [...GST_RATES, Number(form.gstRate)].sort((a, b) => a - b);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const payload = {
      barcode: form.barcode.trim(),
      name: form.name,
      brand: form.brand,
      category: form.category || 'General',
      unit: form.unit,
      description: form.description,
      price: form.price === '' ? null : Number(form.price),
      mrp: form.mrp === '' ? '' : Number(form.mrp),
      gstRate: Number(form.gstRate) || 0,
      stock: form.stock === '' ? 0 : parseInt(form.stock, 10),
      isActive: form.isActive,
    };
    try {
      const saved = product ? await api.admin.updateProduct(product._id, payload) : await api.admin.createProduct(payload);
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="panel product-form" onSubmit={save}>
      <h2>{product ? `Edit ${product.name}` : 'Add a product'}</h2>

      <div className="grid">
        <div className="field">
          <label htmlFor="pf-barcode">Barcode number</label>
          <input
            id="pf-barcode"
            className="input mono"
            inputMode="numeric"
            value={form.barcode}
            onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value.replace(/\D/g, '').slice(0, 14) }))}
            required
            minLength={6}
            autoFocus={!product}
          />
        </div>
        <div className="field span-2">
          <label htmlFor="pf-name">Product name</label>
          <input id="pf-name" className="input" value={form.name} onChange={set('name')} required maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor="pf-brand">Brand</label>
          <input id="pf-brand" className="input" value={form.brand} onChange={set('brand')} maxLength={60} />
        </div>
        <div className="field">
          <label htmlFor="pf-category">Category</label>
          <input id="pf-category" className="input" list="pf-categories" value={form.category} onChange={set('category')} maxLength={60} />
          <datalist id="pf-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="pf-unit">Pack size</label>
          <input id="pf-unit" className="input" value={form.unit} onChange={set('unit')} placeholder="500 g" maxLength={30} />
        </div>
        <div className="field">
          <label htmlFor="pf-price">Selling price (₹, incl. GST)</label>
          <input id="pf-price" className="input" type="number" min="0" step="0.01" value={form.price} onChange={set('price')} required />
        </div>
        <div className="field">
          <label htmlFor="pf-mrp">MRP (₹)</label>
          <input id="pf-mrp" className="input" type="number" min="0" step="0.01" value={form.mrp} onChange={set('mrp')} />
        </div>
        <div className="field">
          <label htmlFor="pf-gst">GST rate</label>
          <select id="pf-gst" className="input" value={form.gstRate} onChange={set('gstRate')}>
            {gstOptions.map((r) => (
              <option key={r} value={String(r)}>
                {r}%
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pf-stock">Stock</label>
          <input id="pf-stock" className="input" type="number" min="0" step="1" value={form.stock} onChange={set('stock')} />
        </div>
        <div className="field span-3">
          <label htmlFor="pf-desc">Description</label>
          <textarea id="pf-desc" className="input" rows={2} value={form.description} onChange={set('description')} maxLength={500} />
        </div>
      </div>

      <label className="check">
        <input type="checkbox" checked={form.isActive} onChange={set('isActive')} />
        Customers can buy this product
      </label>

      {error && <div className="alert" role="alert">{error}</div>}

      <div className="row">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
