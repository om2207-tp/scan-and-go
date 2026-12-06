import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api.js';
import { useStore } from '../context/StoreContext.jsx';
import Receipt from '../components/Receipt.jsx';
import { dateTime, timeOnly } from '../utils/format.js';

function StatusBanner({ order, storeName }) {
  switch (order.status) {
    case 'PAID':
      return (
        <div className="banner banner-go">
          <strong>Show this pass at the exit</strong>
          <span>Staff will check the code below and let you through.</span>
        </div>
      );
    case 'COMPLETED':
      return (
        <div className="banner banner-done">
          <strong>Exit verified at {timeOnly(order.exitVerifiedAt)}</strong>
          <span>Thanks for shopping at {storeName}.</span>
        </div>
      );
    case 'PENDING_PAYMENT':
      return (
        <div className="banner banner-warn">
          <strong>Payment not done yet</strong>
          <Link className="btn btn-primary" to={`/pay/${order._id}`}>Pay now</Link>
        </div>
      );
    default:
      return (
        <div className="banner banner-stop">
          <strong>This order was cancelled</strong>
          <span>It was not paid.</span>
        </div>
      );
  }
}

export default function PassPage() {
  const { id } = useParams();
  const { storeName } = useStore();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);

  const refresh = useCallback(() => api.getOrder(id).then(setOrder), [id]);

  async function requestRefund() {
    if (!window.confirm('Cancel this paid order and process an instant refund?')) return;
    setRefundBusy(true);
    try {
      setOrder(await api.refundOrder(id));
    } catch (err) {
      setError(err.message);
    } finally {
      setRefundBusy(false);
    }
  }

  useEffect(() => {
    refresh().catch((err) => setError(err.message));
  }, [refresh]);

  // Instant real-time updates via Server-Sent Events when the gate verifies the pass
  useEffect(() => {
    if (order?.status !== 'PAID') return undefined;
    const base = import.meta.env.VITE_API_URL || '/api';
    const es = new EventSource(`${base}/orders/${id}/events`);
    es.onmessage = (ev) => {
      try {
        setOrder(JSON.parse(ev.data));
      } catch {
        refresh().catch(() => {});
      }
    };
    const fallbackTimer = setInterval(() => refresh().catch(() => {}), 15000);
    return () => {
      es.close();
      clearInterval(fallbackTimer);
    };
  }, [order?.status, id, refresh]);

  if (error) {
    return (
      <div className="empty">
        <h1>Order not found</h1>
        <p>{error}</p>
        <Link className="btn btn-primary" to="/">Go to scanning</Link>
      </div>
    );
  }
  if (!order) return <p className="loading">Loading your pass…</p>;

  const isPaid = order.status === 'PAID' || order.status === 'COMPLETED';

  return (
    <div className="pass">
      <StatusBanner order={order} storeName={storeName} />

      <Receipt
        animate={order.status === 'PAID'}
        title={storeName}
        meta={
          <>
            <span>{dateTime(order.payment?.paidAt || order.createdAt)}</span>
            <span>Bill {order.orderNo}</span>
            {order.customer?.name && <span>{order.customer.name}</span>}
          </>
        }
        lines={order.items}
        totals={order.totals}
      >
        {isPaid && (
          <div className={`pass-block${order.status === 'COMPLETED' ? ' used' : ''}`}>
            <QRCodeSVG value={order.orderNo} size={132} level="M" marginSize={0} title={`Exit code ${order.orderNo}`} />
            <div className="pass-code" aria-label={`Exit code ${order.orderNo.split('').join(' ')}`}>
              {order.orderNo}
            </div>
            <p>Paid at {timeOnly(order.payment.paidAt)}</p>
            {order.payment.transactionId && <p>Transaction {order.payment.transactionId}</p>}
          </div>
        )}
      </Receipt>

      <div className="stack no-print">
        {order.status === 'PAID' && (
          <button
            type="button"
            className="btn btn-ghost btn-wide text-stop"
            onClick={requestRefund}
            disabled={refundBusy}
          >
            {refundBusy ? 'Refunding…' : 'Cancel & Refund Order'}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-wide" onClick={() => window.print()}>
          Print bill
        </button>
        <Link className="btn btn-ghost btn-wide" to="/">Start a new cart</Link>
      </div>
    </div>
  );
}
