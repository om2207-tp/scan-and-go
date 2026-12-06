import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { rupees } from '../../utils/format.js';

export default function Coupons() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('PERCENT');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrderAmount, setMinOrderAmount] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const list = await api.admin.coupons();
      setCoupons(list);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function onCreate(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const created = await api.admin.createCoupon({
        code,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: minOrderAmount ? Number(minOrderAmount) : 0,
        maxDiscount: discountType === 'PERCENT' && maxDiscount ? Number(maxDiscount) : undefined,
        description,
      });
      setCoupons((prev) => [created, ...prev]);
      setCode('');
      setDiscountValue('');
      setMinOrderAmount('');
      setMaxDiscount('');
      setDescription('');
      setNotice(`Offer coupon "${created.code}" added.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onToggle(c) {
    setError('');
    setNotice('');
    try {
      const updated = await api.admin.toggleCoupon(c._id);
      setCoupons((prev) => prev.map((x) => (x._id === c._id ? updated : x)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function onDelete(c) {
    if (!window.confirm(`Delete offer coupon "${c.code}"?`)) return;
    setError('');
    setNotice('');
    try {
      await api.admin.deleteCoupon(c._id);
      setCoupons((prev) => prev.filter((x) => x._id !== c._id));
      setNotice(`Coupon "${c.code}" deleted.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Offer coupons</h1>

      <section className="panel">
        <h2>Add new offer coupon</h2>
        <form className="product-form" onSubmit={onCreate}>
          <div className="grid">
            <div className="field">
              <label htmlFor="c-code">Coupon code</label>
              <input
                id="c-code"
                className="input mono"
                placeholder="ICE10"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24))}
                required
                minLength={3}
              />
            </div>

            <div className="field">
              <label htmlFor="c-type">Discount type</label>
              <select
                id="c-type"
                className="input"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FLAT">Flat amount (₹)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="c-val">
                {discountType === 'PERCENT' ? 'Discount (%)' : 'Discount (₹)'}
              </label>
              <input
                id="c-val"
                type="number"
                min="1"
                max={discountType === 'PERCENT' ? '90' : undefined}
                className="input"
                placeholder={discountType === 'PERCENT' ? '10' : '50'}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="c-min">Min order (₹)</label>
              <input
                id="c-min"
                type="number"
                min="0"
                className="input"
                placeholder="0"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
              />
            </div>

            {discountType === 'PERCENT' && (
              <div className="field">
                <label htmlFor="c-max">Max discount (₹)</label>
                <input
                  id="c-max"
                  type="number"
                  min="1"
                  className="input"
                  placeholder="Optional"
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                />
              </div>
            )}

            <div className="field span-2">
              <label htmlFor="c-desc">Description</label>
              <input
                id="c-desc"
                className="input"
                placeholder="10% off on orders above ₹200"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={120}
              />
            </div>
          </div>

          {error && <div className="alert" role="alert">{error}</div>}
          {notice && <div className="notice" role="status">{notice}</div>}

          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Adding coupon…' : 'Add offer coupon'}
          </button>
        </form>
      </section>

      <h2>All coupons</h2>
      {loading ? (
        <p className="loading">Loading…</p>
      ) : coupons.length === 0 ? (
        <p className="muted">No offer coupons yet. Add one above.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Offer</th>
                <th className="num">Min order</th>
                <th>Status</th>
                <th className="actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c._id} className={c.isActive ? '' : 'inactive'}>
                  <td className="mono">
                    <strong>{c.code}</strong>
                    {c.description && <div className="muted">{c.description}</div>}
                  </td>
                  <td>
                    {c.discountType === 'PERCENT'
                      ? `${c.discountValue}% off${c.maxDiscount ? ` (up to ${rupees(c.maxDiscount)})` : ''}`
                      : `${rupees(c.discountValue)} off`}
                  </td>
                  <td className="num">{c.minOrderAmount > 0 ? rupees(c.minOrderAmount) : '—'}</td>
                  <td>
                    <span className={`badge ${c.isActive ? 'badge-paid' : 'badge-completed'}`}>
                      {c.isActive ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  <td className="actions">
                    <button type="button" className="link-btn" onClick={() => onToggle(c)}>
                      {c.isActive ? 'Pause' : 'Activate'}
                    </button>
                    <button type="button" className="link-btn danger" onClick={() => onDelete(c)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
