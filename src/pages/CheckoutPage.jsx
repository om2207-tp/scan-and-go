import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import Receipt from '../components/Receipt.jsx';
import { rupees } from '../utils/format.js';
import { rememberOrder } from '../utils/myOrders.js';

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
  const [name, setName] = useState(() => savedCustomer().name || '');
  const [phone, setPhone] = useState(() => savedCustomer().phone || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!items.length) return <Navigate to="/cart" replace />;

  async function placeOrder(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const order = await api.createOrder({
        items: items.map((i) => ({ barcode: i.product.barcode, qty: i.qty })),
        customer: { name, phone },
      });
      localStorage.setItem('sg_customer', JSON.stringify({ name, phone }));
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

        <Receipt
          title={storeName}
          meta="Bill preview"
          lines={lines}
          totals={{ mrpTotal: totals.mrpTotal, savings: totals.savings, gstAmount: totals.gst, grandTotal: totals.total }}
        />

        {error && (
          <div className="alert" role="alert">
            {error} <Link to="/cart">Edit cart</Link>
          </div>
        )}

        <button className="btn btn-primary btn-wide" disabled={busy}>
          {busy ? 'Placing order…' : `Place order and pay ${rupees(totals.total)}`}
        </button>
        <p className="muted center">You'll pay on the next screen.</p>
      </form>
    </>
  );
}
