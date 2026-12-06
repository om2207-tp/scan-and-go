import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import Receipt from '../components/Receipt.jsx';
import { rupees } from '../utils/format.js';

export default function PayPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const cart = useCart();
  const { storeName, merchantUpiId = 'merchant@upi', razorpayKeyId } = useStore();

  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [transactionId, setTransactionId] = useState('');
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

  const total = rupees(order.totals.grandTotal);
  const upiUri = `upi://pay?pa=${encodeURIComponent(merchantUpiId)}&pn=${encodeURIComponent(storeName)}&am=${order.totals.grandTotal}&cu=INR&tn=${encodeURIComponent(`Order ${order.orderNo}`)}`;

  async function verifyUpiPayment(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.payOrder(id, { transactionId });
      cart.clear();
      navigate(`/pass/${id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function payWithRazorpay() {
    setBusy(true);
    setError('');
    try {
      const rp = await api.createPayment(id);
      if (!window.Razorpay) {
        throw new Error('Razorpay checkout script not loaded.');
      }
      const rzp = new window.Razorpay({
        key: rp.keyId,
        amount: rp.amount,
        currency: rp.currency,
        name: storeName,
        description: `Order ${order.orderNo}`,
        order_id: rp.razorpayOrderId,
        handler: async (response) => {
          try {
            await api.payOrder(id, response);
            cart.clear();
            navigate(`/pass/${id}`, { replace: true });
          } catch (err) {
            setError(err.message);
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      rzp.open();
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

  return (
    <div className="pay">
      <p className="pay-to">Amount to pay</p>
      <p className="pay-amount">{total}</p>
      <p className="muted">
        Order {order.orderNo}, {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
      </p>

      <Receipt title={storeName} meta="Your bill" lines={order.items} totals={order.totals} />

      <div className="panel" style={{ marginTop: 16, textAlign: 'center' }}>
        <h2 style={{ marginBottom: 8 }}>Scan &amp; Pay via UPI</h2>
        <div style={{ display: 'inline-block', padding: 12, background: '#fff', borderRadius: 12 }}>
          <QRCodeSVG value={upiUri} size={160} level="M" title="UPI Payment QR" />
        </div>
        <p className="muted" style={{ marginTop: 8, marginBottom: 12 }}>
          UPI ID: <span className="mono">{merchantUpiId}</span>
        </p>
        <a href={upiUri} className="btn btn-outline btn-wide">
          Open UPI App (GPay / PhonePe / Paytm)
        </a>
      </div>

      {razorpayKeyId && (
        <button
          type="button"
          className="btn btn-primary btn-wide btn-lg"
          style={{ marginBottom: 12 }}
          onClick={payWithRazorpay}
          disabled={busy}
        >
          {busy ? 'Opening Razorpay…' : `Pay ${total} via Razorpay`}
        </button>
      )}

      <form className="form" onSubmit={verifyUpiPayment}>
        <div className="field">
          <label htmlFor="utr">Enter UPI UTR / Transaction Reference ID</label>
          <input
            id="utr"
            className="input mono"
            placeholder="e.g. 412345678901"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            required
            minLength={8}
          />
        </div>

        {error && <div className="alert" role="alert">{error}</div>}

        <button className="btn btn-primary btn-wide btn-lg" disabled={busy || transactionId.length < 8}>
          {busy ? 'Verifying payment…' : `Verify & Complete ${total}`}
        </button>
      </form>

      <div className="center" style={{ marginTop: 14 }}>
        <button type="button" className="link-btn danger" onClick={cancel} disabled={busy}>
          Cancel order
        </button>
      </div>
    </div>
  );
}
