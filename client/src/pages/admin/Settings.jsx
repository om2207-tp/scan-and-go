import { useEffect, useState } from 'react';
import { api } from '../../api.js';

export default function Settings() {
  const [storeName, setStoreName] = useState('');
  const [merchantUpiId, setMerchantUpiId] = useState('');
  const [showSamples, setShowSamples] = useState(false);
  const [gateWebhookUrl, setGateWebhookUrl] = useState('');
  const [staffList, setStaffList] = useState([]);

  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('KIOSK');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    Promise.all([api.admin.settings(), api.admin.staff()])
      .then(([cfg, staff]) => {
        setStoreName(cfg.storeName || '');
        setMerchantUpiId(cfg.merchantUpiId || '');
        setShowSamples(Boolean(cfg.showSamples));
        setGateWebhookUrl(cfg.gateWebhookUrl || '');
        setStaffList(staff);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function saveSettings(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.admin.updateSettings({ storeName, merchantUpiId, showSamples, gateWebhookUrl });
      setNotice('Store settings saved. Changes take effect immediately.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addStaff(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await api.admin.createStaff({
        username: newUsername,
        password: newPassword,
        role: newRole,
      });
      setStaffList((prev) => [created, ...prev]);
      setNewUsername('');
      setNewPassword('');
      setNotice(`Added ${created.role} account "${created.username}".`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeStaff(s) {
    if (!window.confirm(`Remove staff account "${s.username}"?`)) return;
    try {
      await api.admin.deleteStaff(s._id);
      setStaffList((prev) => prev.filter((x) => x._id !== s._id));
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <p className="loading">Loading…</p>;

  return (
    <>
      <h1>Store Settings &amp; Staff</h1>

      {error && <div className="alert" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}

      <section className="panel">
        <h2>Store &amp; Gate Configuration</h2>
        <form className="form" onSubmit={saveSettings}>
          <div className="field">
            <label htmlFor="st-name">Store name</label>
            <input
              id="st-name"
              className="input"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="st-upi">Merchant UPI ID (for live UPI QR &amp; deep-links)</label>
            <input
              id="st-upi"
              className="input mono"
              value={merchantUpiId}
              onChange={(e) => setMerchantUpiId(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="st-hook">Turnstile Hardware Webhook URL (optional)</label>
            <input
              id="st-hook"
              type="url"
              className="input mono"
              placeholder="http://localhost:8080/unlock"
              value={gateWebhookUrl}
              onChange={(e) => setGateWebhookUrl(e.target.value)}
            />
          </div>

          <label className="check">
            <input
              type="checkbox"
              checked={showSamples}
              onChange={(e) => setShowSamples(e.target.checked)}
            />
            Show sample barcodes on shop page
          </label>

          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save Store Settings'}
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Staff &amp; Unmanned Gate Kiosk Accounts</h2>
        <p className="muted">
          <strong>KIOSK</strong> accounts stay signed in for 365 days so unmanned exit gate tablets never log out.
        </p>

        <form className="product-form" onSubmit={addStaff} style={{ marginBottom: 18 }}>
          <div className="grid">
            <div className="field">
              <label htmlFor="sf-user">Username</label>
              <input
                id="sf-user"
                className="input"
                placeholder="gate-kiosk-1"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                required
                minLength={3}
              />
            </div>
            <div className="field">
              <label htmlFor="sf-pass">Password</label>
              <input
                id="sf-pass"
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <div className="field">
              <label htmlFor="sf-role">Role</label>
              <select id="sf-role" className="input" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                <option value="KIOSK">Kiosk (365d session)</option>
                <option value="MANAGER">Manager (24h session)</option>
              </select>
            </div>
          </div>
          <button className="btn btn-outline">Add staff account</button>
        </form>

        {staffList.length === 0 ? (
          <p className="muted">No additional staff accounts yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Role</th>
                  <th className="actions">Action</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((s) => (
                  <tr key={s._id}>
                    <td className="mono">{s.username}</td>
                    <td>
                      <span className={`badge ${s.role === 'KIOSK' ? 'badge-paid' : 'badge-completed'}`}>
                        {s.role}
                      </span>
                    </td>
                    <td className="actions">
                      <button type="button" className="link-btn danger" onClick={() => removeStaff(s)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
