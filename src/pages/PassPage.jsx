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

  const refresh = useCallback(() => api.getOrder(id).then(setOrder), [id]);

  useEffect(() => {
    refresh().catch((err) => setError(err.message));
  }, [refresh]);

  // While the pass is valid, check every few seconds whether staff have verified it
  useEffect(() => {
    if (order?.status !== 'PAID') return undefined;
    const timer = setInterval(() => refresh().catch(() => {}), 5000);
    return () => clearInterval(timer);
  }, [order?.status, refresh]);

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
        <button type="button" className="btn btn-ghost btn-wide" onClick={() => window.print()}>
          Print bill
        </button>
        <Link className="btn btn-ghost btn-wide" to="/">Start a new cart</Link>
      </div>
    </div>
  );
}
