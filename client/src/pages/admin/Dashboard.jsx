import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { rupees } from '../../utils/format.js';

function SalesAreaChart({ data = [] }) {
  const maxSales = Math.max(100, ...data.map((d) => d.sales));
  const width = 320;
  const height = 130;
  const padX = 14;
  const padY = 16;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const pts = data.map((d, idx) => {
    const x = padX + (data.length > 1 ? (idx / (data.length - 1)) * usableW : usableW / 2);
    const y = padY + usableH - (d.sales / maxSales) * usableH;
    return { x, y, ...d };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = pts.length
    ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
    : '';

  return (
    <div className="panel chart-card">
      <div className="chart-head">
        <h2>Revenue trend</h2>
        <span className="muted">7-day curve</span>
      </div>
      <svg className="area-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="7-day revenue trend area chart">
        <defs>
          <linearGradient id="ice-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4DB6D6" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#A9E4F7" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {areaPath && <path d={areaPath} fill="url(#ice-area)" />}
        {linePath && <path d={linePath} fill="none" stroke="#1E7EA0" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />}
        {pts.map((p) => (
          <g key={p.date}>
            <circle cx={p.x} cy={p.y} r="3.8" fill="#0B2A3D" stroke="#A9E4F7" strokeWidth="1.5" />
            <text x={p.x} y={height - 2} textAnchor="middle" className="area-label">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function SalesBarChart({ data = [] }) {
  const maxSales = Math.max(100, ...data.map((d) => d.sales));
  return (
    <div className="panel chart-card">
      <div className="chart-head">
        <h2>Last 7 days sales</h2>
        <span className="muted">Paid &amp; completed orders</span>
      </div>
      <div className="bar-chart" role="img" aria-label="Last 7 days sales bar chart">
        {data.map((d) => {
          const pct = Math.max(4, Math.round((d.sales / maxSales) * 100));
          return (
            <div key={d.date} className="bar-col" title={`${d.date}: ${rupees(d.sales)} (${d.orders} orders)`}>
              <span className="bar-val">{d.sales > 0 ? rupees(d.sales) : '—'}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ height: `${pct}%` }} />
              </div>
              <span className="bar-label">{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusDonutChart({ breakdown = {} }) {
  const segments = [
    { key: 'COMPLETED', label: 'Completed', color: '#1E7EA0', count: breakdown.COMPLETED || 0 },
    { key: 'PAID', label: 'At exit gate', color: '#4DB6D6', count: breakdown.PAID || 0 },
    { key: 'PENDING_PAYMENT', label: 'Pending pay', color: '#8a5a00', count: breakdown.PENDING_PAYMENT || 0 },
    { key: 'CANCELLED', label: 'Cancelled', color: '#c8372d', count: breakdown.CANCELLED || 0 },
  ];
  const total = segments.reduce((s, seg) => s + seg.count, 0);
  const r = 42;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="panel chart-card">
      <div className="chart-head">
        <h2>Orders by status</h2>
        <span className="muted">{total} total</span>
      </div>
      <div className="donut-wrap">
        <svg className="donut-svg" viewBox="0 0 110 110" aria-label="Orders by status donut chart">
          <circle cx="55" cy="55" r={r} fill="none" stroke="#DCF0F8" strokeWidth="14" />
          {total > 0 &&
            segments.map((seg) => {
              if (!seg.count) return null;
              const dash = (seg.count / total) * circ;
              const el = (
                <circle
                  key={seg.key}
                  cx="55"
                  cy="55"
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${circ - dash}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 55 55)"
                />
              );
              offset += dash;
              return el;
            })}
          <text x="55" y="54" textAnchor="middle" className="donut-total">
            {total}
          </text>
          <text x="55" y="68" textAnchor="middle" className="donut-sub">
            orders
          </text>
        </svg>

        <ul className="donut-legend">
          {segments.map((seg) => (
            <li key={seg.key}>
              <span className="legend-dot" style={{ background: seg.color }} />
              <span>{seg.label}</span>
              <strong>{seg.count}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function TopProductsChart({ items = [] }) {
  const maxQty = Math.max(1, ...items.map((i) => i.qty));
  return (
    <div className="panel chart-card chart-wide">
      <div className="chart-head">
        <h2>Top selling products</h2>
        <span className="muted">By units sold</span>
      </div>
      {items.length === 0 ? (
        <p className="muted">No paid orders yet to rank products.</p>
      ) : (
        <ul className="hbar-list">
          {items.map((item) => (
            <li key={item.name} className="hbar-item">
              <div className="hbar-meta">
                <span>{item.name}</span>
                <span className="mono">
                  {item.qty} sold · {rupees(item.revenue)}
                </span>
              </div>
              <div className="hbar-track">
                <div className="hbar-fill" style={{ width: `${Math.round((item.qty / maxQty) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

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

      <div className="charts-grid">
        <SalesAreaChart data={stats.dailySales} />
        <SalesBarChart data={stats.dailySales} />
        <StatusDonutChart breakdown={stats.statusBreakdown} />
        <TopProductsChart items={stats.topProducts} />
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
