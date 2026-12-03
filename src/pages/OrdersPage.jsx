import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { dateTime, rupees } from '../utils/format.js';
import { listMyOrders } from '../utils/myOrders.js';

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    const mine = listMyOrders();
    Promise.allSettled(mine.map((o) => api.getOrder(o.id))).then((results) =>
      setOrders(results.filter((r) => r.status === 'fulfilled').map((r) => r.value))
    );
  }, []);

  if (!orders) return <p className="loading">Loading your orders…</p>;

  if (!orders.length) {
    return (
      <div className="empty">
        <h1>No orders yet</h1>
        <p>Orders you place on this device show up here, with their exit passes.</p>
        <Link className="btn btn-primary" to="/">Start shopping</Link>
      </div>
    );
  }

  return (
    <>
      <h1>My orders</h1>
      <ul className="order-list">
        {orders.map((o) => (
          <li key={o._id}>
            <Link to={o.status === 'PENDING_PAYMENT' ? `/pay/${o._id}` : `/pass/${o._id}`} className="order-row">
              <div>
                <div className="order-code mono">{o.orderNo}</div>
                <div className="muted">
                  {dateTime(o.createdAt)}, {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}
                </div>
              </div>
              <div className="order-right">
                <strong>{rupees(o.totals.grandTotal)}</strong>
                <StatusBadge status={o.status} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
