import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { rupees } from '../../utils/format.js';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin.stats().then(setStats).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert">{error}</div>;
  if (!stats) return <p className="loading">Loading…</p>;

  return (
    <>
      <h1>Today</h1>

      <div className="stat-strip">
        <div className="stat stat-main">
          <span className="stat-value">{rupees(stats.salesToday)}</span>
          <span className="stat-label">Sales today</span>
        </div>
        <div className="stat">
          <span className="stat-value">{stats.ordersToday}</span>
          <span className="stat-label">Paid orders</span>
        </div>
        <div className="stat">
          <span className="stat-value">{stats.itemsSoldToday}</span>
          <span className="stat-label">Items sold</span>
        </div>
      </div>

      <h2>Needs attention</h2>
      <ul className="todo-list">
        <li>
          <Link to="/admin/gate">
            <strong>{stats.awaitingExit}</strong> paid {stats.awaitingExit === 1 ? 'customer has' : 'customers have'} not passed the exit yet
          </Link>
        </li>
        <li>
          <Link to="/admin/orders?status=PENDING_PAYMENT">
            <strong>{stats.pendingPayments}</strong> {stats.pendingPayments === 1 ? 'order is' : 'orders are'} waiting for payment
          </Link>
        </li>
      </ul>

      <h2>Running low</h2>
      {stats.lowStock.length === 0 ? (
        <p className="muted">All {stats.productCount} products have more than 5 in stock.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Barcode</th>
                <th className="num">Stock</th>
              </tr>
            </thead>
            <tbody>
              {stats.lowStock.map((p) => (
                <tr key={p._id}>
                  <td>
                    {p.name} <span className="muted">{p.unit}</span>
                  </td>
                  <td className="mono">{p.barcode}</td>
                  <td className={`num ${p.stock === 0 ? 'text-stop' : 'text-warn'}`}>{p.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        <Link to="/admin/products">Manage products</Link>
      </p>
    </>
  );
}
