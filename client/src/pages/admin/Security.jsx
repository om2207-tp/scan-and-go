import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { dateTime } from '../../utils/format.js';

const TYPE_LABELS = {
  UNPAID_EXIT_ATTEMPT: 'Unpaid exit attempt',
  WEIGHT_MISMATCH: 'Bag weight mismatch',
  DUPLICATE_PASS: 'Duplicate pass reuse',
  INVALID_PASS: 'Invalid pass code',
  EAS_TAG_TRIGGERED: 'EAS / RFID gate alarm',
};

export default function Security() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setData(await api.admin.security());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function resolve(id) {
    try {
      const updated = await api.admin.resolveAlert(id);
      setData((prev) => ({
        ...prev,
        activeAlerts: Math.max(0, prev.activeAlerts - 1),
        alerts: prev.alerts.map((a) => (a._id === id ? updated : a)),
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function simulateEas() {
    setBusy(true);
    try {
      await api.admin.triggerEasAlert('EAS/RFID sensor detected un-deactivated unpaid item at exit.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) return <div className="alert">{error}</div>;
  if (!data) return <p className="loading">Loading…</p>;

  return (
    <>
      <div className="page-head">
        <h1>Unmanned Store Security</h1>
        <button type="button" className="btn btn-outline btn-sm" onClick={simulateEas} disabled={busy}>
          {busy ? 'Triggering…' : 'Test EAS/RFID Alarm'}
        </button>
      </div>

      <p className="muted">
        Automated protection for unmanned stalls &amp; malls: blocks unpaid orders, detects extra bag weight, prevents
        exit-pass reuse, and logs EAS/RFID tag triggers.
      </p>

      <div className="stat-strip">
        <div className="stat stat-main">
          <span className="stat-value">Auto</span>
          <span className="stat-label">Turnstile gate mode</span>
        </div>
        <div className="stat">
          <span className={`stat-value ${data.activeAlerts > 0 ? 'text-stop' : 'text-go'}`}>{data.activeAlerts}</span>
          <span className="stat-label">Active alerts</span>
        </div>
        <div className="stat">
          <span className="stat-value">{data.blockedToday}</span>
          <span className="stat-label">Blocked today</span>
        </div>
        <div className="stat">
          <span className="stat-value">{data.verifiedToday}</span>
          <span className="stat-label">Verified exits today</span>
        </div>
      </div>

      {error && <div className="alert" role="alert">{error}</div>}

      <h2>Security Incident Log</h2>
      {data.alerts.length === 0 ? (
        <p className="muted">No security incidents recorded. All exits are clean.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Incident</th>
                <th>Order</th>
                <th>Details</th>
                <th>Time</th>
                <th>Status</th>
                <th className="actions">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.alerts.map((a) => (
                <tr key={a._id} className={a.resolved ? 'inactive' : ''}>
                  <td>
                    <span className={`badge ${a.severity === 'CRITICAL' ? 'badge-cancelled' : 'badge-pending_payment'}`}>
                      {TYPE_LABELS[a.type] || a.type}
                    </span>
                  </td>
                  <td className="mono">{a.orderNo || '—'}</td>
                  <td>{a.message}</td>
                  <td className="muted">{dateTime(a.createdAt)}</td>
                  <td>
                    <span className={`badge ${a.resolved ? 'badge-completed' : 'badge-cancelled'}`}>
                      {a.resolved ? 'Resolved' : 'Active'}
                    </span>
                  </td>
                  <td className="actions">
                    {!a.resolved && (
                      <button type="button" className="link-btn" onClick={() => resolve(a._id)}>
                        Clear alarm
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
