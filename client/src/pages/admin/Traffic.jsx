import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { dateTime } from '../../utils/format.js';

function BreakdownCard({ title, rows = [], total = 1 }) {
  const safeTotal = Math.max(1, total);
  return (
    <div className="panel chart-card">
      <div className="chart-head">
        <h2>{title}</h2>
        <span className="muted">{total} visits</span>
      </div>
      {rows.length === 0 ? (
        <p className="muted">No visits recorded yet.</p>
      ) : (
        <ul className="hbar-list">
          {rows.map((r) => {
            const pct = Math.round((r.count / safeTotal) * 100);
            return (
              <li key={r.name} className="hbar-item">
                <div className="hbar-meta">
                  <span>{r.name}</span>
                  <span className="mono">
                    {r.count} ({pct}%)
                  </span>
                </div>
                <div className="hbar-track">
                  <div className="hbar-fill" style={{ width: `${Math.max(4, pct)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function Traffic() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin.traffic().then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert">{error}</div>;
  if (!data) return <p className="loading">Loading…</p>;

  const maxDaily = Math.max(5, ...data.dailyVisits.map((d) => d.visits));

  return (
    <>
      <h1>Website Traffic &amp; Platforms</h1>
      <p className="muted">Live count of visitors across Mobile, Tablet, Desktop, OS, and Browsers.</p>

      <div className="stat-strip">
        <div className="stat stat-main">
          <span className="stat-value">{data.totalVisits}</span>
          <span className="stat-label">Total page visits</span>
        </div>
        <div className="stat">
          <span className="stat-value">{data.uniqueVisitors}</span>
          <span className="stat-label">Unique users</span>
        </div>
        <div className="stat">
          <span className="stat-value">{data.visitsToday}</span>
          <span className="stat-label">Visits today</span>
        </div>
        <div className="stat">
          <span className="stat-value">{data.uniqueToday}</span>
          <span className="stat-label">Unique users today</span>
        </div>
      </div>

      <div className="charts-grid">
        <div className="panel chart-card chart-wide">
          <div className="chart-head">
            <h2>Last 7 days visitors</h2>
            <span className="muted">Visits &amp; unique users</span>
          </div>
          <div className="bar-chart" role="img" aria-label="Last 7 days website visits">
            {data.dailyVisits.map((d) => {
              const pct = Math.max(4, Math.round((d.visits / maxDaily) * 100));
              return (
                <div key={d.date} className="bar-col" title={`${d.date}: ${d.visits} visits (${d.unique} unique)`}>
                  <span className="bar-val">{d.visits || '—'}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ height: `${pct}%` }} />
                  </div>
                  <span className="bar-label">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <BreakdownCard title="By Platform" rows={data.byPlatform} total={data.totalVisits} />
        <BreakdownCard title="By Operating System" rows={data.byOs} total={data.totalVisits} />
        <BreakdownCard title="By Browser" rows={data.byBrowser} total={data.totalVisits} />

        <div className="panel chart-card">
          <div className="chart-head">
            <h2>Top Pages</h2>
            <span className="muted">Most visited</span>
          </div>
          {data.topPages.length === 0 ? (
            <p className="muted">No page views yet.</p>
          ) : (
            <ul className="hbar-list">
              {data.topPages.map((p) => (
                <li key={p.path} className="hbar-item">
                  <div className="hbar-meta">
                    <span className="mono">{p.path}</span>
                    <span className="mono">{p.count}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <h2>Recent Visits</h2>
      {data.recentVisits.length === 0 ? (
        <p className="muted">No visits recorded yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Platform</th>
                <th>OS</th>
                <th>Browser</th>
                <th>Page</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {data.recentVisits.map((v) => (
                <tr key={v._id}>
                  <td>
                    <span className="badge badge-paid">{v.platform}</span>
                  </td>
                  <td>{v.os}</td>
                  <td>{v.browser}</td>
                  <td className="mono">{v.path}</td>
                  <td className="muted">{dateTime(v.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
