import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import Receipt from '../components/Receipt.jsx';
import { rupees } from '../utils/format.js';
import { rememberOrder } from '../utils/myOrders.js';
import { useAuth } from '../context/AuthContext.jsx';

function savedCustomer() {
  try {
    return JSON.parse(localStorage.getItem('sg_customer')) || {};
  } catch {
    return {};
  }
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { storeName } = useStore();
  const { items, totals } = useCart();
  const { user } = useAuth();
  const [name, setName] = useState(() => user?.name || savedCustomer().name || '');
  const [phone, setPhone] = useState(() => user?.phone || savedCustomer().phone || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [activeCoupons, setActiveCoupons] = useState([]);

  useEffect(() => {
    api.coupons.active().then(setActiveCoupons).catch(() => setActiveCoupons([]));
  }, []);

  if (!items.length) return <Navigate to="/cart" replace />;

  const couponDiscount = appliedCoupon?.discountAmount || 0;
  const finalTotal = Math.max(0, Math.round((totals.total - couponDiscount) * 100) / 100);

  async function applyCoupon(codeToApply = couponInput) {
    const clean = String(codeToApply || '').trim().toUpperCase();
    if (!clean) return;
    setCouponBusy(true);
    setCouponError('');
    try {
      const res = await api.coupons.validate(clean, totals.total);
      setAppliedCoupon(res);
      setCouponInput(res.coupon.code);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
    } finally {
      setCouponBusy(false);
    }
  }

  async function placeOrder(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const customer = user ? { name: user.name, phone: user.phone } : { name, phone };
      const order = await api.createOrder({
        items: items.map((i) => ({ barcode: i.product.barcode, qty: i.qty })),
        customer,
        ...(appliedCoupon ? { couponCode: appliedCoupon.coupon.code } : {}),
      });
      localStorage.setItem('sg_customer', JSON.stringify(customer));
      rememberOrder(order);
      navigate(`/pay/${order._id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const lines = items.map(({ product, qty }) => ({
    barcode: product.barcode,
    name: product.name,
    unit: product.unit,
    qty,
    price: product.price,
    lineTotal: (Math.round(product.price * 100) * qty) / 100,
  }));

  return (
    <>
      <h1>Checkout</h1>

      <form className="form" onSubmit={placeOrder}>
        {user ? (
          <p className="notice">
            Ordering as <strong>{user.name}</strong> · +91 {user.phone}
          </p>
        ) : (
          <>
            <p className="muted">
              <Link to="/login">Log in</Link> to save this bill to your account, or continue as a guest.
            </p>
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={60} />
            </div>
            <div className="field">
              <label htmlFor="phone">Mobile number</label>
              <div className="input-prefix">
                <span>+91</span>
                <input
                  id="phone"
                  className="input"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  required
                  pattern="[6-9][0-9]{9}"
                  title="10-digit Indian mobile number"
                />
              </div>
            </div>
          </>
        )}

        <div className="coupon-box">
          <div className="coupon-row">
            <input
              type="text"
              className="input mono"
              placeholder="Offer coupon code (e.g. ICE10)"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              disabled={Boolean(appliedCoupon)}
              aria-label="Offer coupon code"
            />
            {appliedCoupon ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setAppliedCoupon(null);
                  setCouponInput('');
                  setCouponError('');
                }}
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline"
                disabled={couponBusy || !couponInput.trim()}
                onClick={() => applyCoupon()}
              >
                {couponBusy ? 'Applying…' : 'Apply'}
              </button>
            )}
          </div>

          {couponError && <p className="text-stop coupon-msg">{couponError}</p>}
          {appliedCoupon && (
            <p className="text-go coupon-msg">
              Coupon <strong>{appliedCoupon.coupon.code}</strong> applied — you save {rupees(couponDiscount)}!
            </p>
          )}

          {!appliedCoupon && activeCoupons.length > 0 && (
            <div className="coupon-offers">
              <span className="muted">Available offers:</span>
              <div className="cat-pills">
                {activeCoupons.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    className="cat-pill"
                    title={c.description || c.code}
                    onClick={() => applyCoupon(c.code)}
                  >
                    <strong className="mono">{c.code}</strong>{' '}
                    {c.discountType === 'PERCENT' ? `${c.discountValue}% off` : `${rupees(c.discountValue)} off`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <Receipt
          title={storeName}
          meta="Bill preview"
          lines={lines}
          totals={{
            mrpTotal: totals.mrpTotal,
            savings: totals.savings,
            couponDiscount,
            couponCode: appliedCoupon?.coupon.code,
            gstAmount: totals.gst,
            grandTotal: finalTotal,
          }}
        />

        {error && (
          <div className="alert" role="alert">
            {error} <Link to="/cart">Edit cart</Link>
          </div>
        )}

        <button className="btn btn-primary btn-wide" disabled={busy}>
          {busy ? 'Placing order…' : `Place order and pay ${rupees(finalTotal)}`}
        </button>
        <p className="muted center">You'll pay on the next screen.</p>
      </form>
    </>
  );
}
