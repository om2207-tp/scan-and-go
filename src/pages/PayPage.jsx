import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import Receipt from '../components/Receipt.jsx';
import { rupees } from '../utils/format.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Demo payment: one button marks the order as paid.
 * No real money is charged. Swap this for a payment gateway later.
 */
export default function PayPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const cart = useCart();
  const { storeName } = useStore();

  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getOrder(id).then(setOrder).catch((err) => setLoadError(err.message));
  }, [id]);

  if (loadError) {
    return (
      <div className="empty">
        <h1>Order not found</h1>
        <p>{loadError}</p>
        <Link className="btn btn-primary" to="/">Go to scanning</Link>
      </div>
    );
  }
  if (!order) return <p className="loading">Loading order…</p>;
  if (order.status !== 'PENDING_PAYMENT') return <Navigate to={`/pass/${id}`} replace />;

  async function pay() {
    setBusy(true);
    setError('');
    try {
      // short pause so it feels like a payment being processed
      await Promise.all([api.payOrder(id), wait(1200)]);
      cart.clear();
      navigate(`/pass/${id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function cancel() {
    if (!window.confirm('Cancel this order? Your cart stays as it is.')) return;
    try {
      await api.cancelOrder(id);
      navigate('/cart');
    } catch (err) {
      setError(err.message);
    }
  }

  const total = rupees(order.totals.grandTotal);

  return (
    <div className="pay">
      <p className="pay-to">Amount to pay</p>
      <p className="pay-amount">{total}</p>
      <p className="muted">
        Order {order.orderNo}, {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
      </p>

      <Receipt title={storeName} meta="Your bill" lines={order.items} totals={order.totals} />

      {error && <div className="alert" role="alert">{error}</div>}

      <button type="button" className="btn btn-primary btn-wide btn-lg" onClick={pay} disabled={busy}>
        {busy ? 'Processing payment…' : `Pay ${total}`}
      </button>
      <p className="muted center pay-note">This is a demo payment. No real money is charged.</p>

      <button type="button" className="link-btn danger" onClick={cancel} disabled={busy}>
        Cancel order
      </button>
    </div>
  );
}
