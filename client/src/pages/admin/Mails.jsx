import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { dateTime } from '../../utils/format.js';

export default function Mails() {
  const [mails, setMails] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin
      .feedback()
      .then(setMails)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    if (filter === 'COMPLAINT') return mails.filter((m) => m.type === 'COMPLAINT');
    if (filter === 'REVIEW') return mails.filter((m) => m.type === 'REVIEW');
    if (filter === 'UNREAD') return mails.filter((m) => !m.isRead);
    return mails;
  }, [mails, filter]);

  async function toggleRead(mail) {
    try {
      const updated = await api.admin.toggleFeedbackRead(mail._id);
      setMails((prev) => prev.map((m) => (m._id === mail._id ? updated : m)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(mail) {
    if (!window.confirm(`Delete message from ${mail.name}?`)) return;
    try {
      await api.admin.deleteFeedback(mail._id);
      setMails((prev) => prev.filter((m) => m._id !== mail._id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Customer Mails</h1>

      <div className="toolbar">
        <div className="segmented" role="tablist" aria-label="Filter mails">
          {[
            ['ALL', `All (${mails.length})`],
            ['COMPLAINT', 'Complaints'],
            ['REVIEW', 'Reviews'],
            ['UNREAD', `Unread (${mails.filter((m) => !m.isRead).length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={filter === key ? 'active' : ''}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert" role="alert">{error}</div>}

      {loading ? (
        <p className="loading">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="muted">No mails in this view.</p>
      ) : (
        <div className="mail-list">
          {visible.map((m) => (
            <article key={m._id} className={`panel mail-card${m.isRead ? ' mail-read' : ''}`}>
              <div className="mail-head">
                <div>
                  <span className={`badge ${m.type === 'COMPLAINT' ? 'badge-cancelled' : 'badge-paid'}`}>
                    {m.type === 'COMPLAINT' ? 'Complaint' : 'Review'}
                  </span>
                  {!m.isRead && <span className="badge badge-pending_payment mail-unread-badge">Unread</span>}
                  <strong className="mail-sender">{m.name}</strong>
                  <span className="muted"> · {m.email}</span>
                </div>
                <span className="muted mail-date">{dateTime(m.createdAt)}</span>
              </div>

              {m.subject && <h2 className="mail-subject">{m.subject}</h2>}
              <p className="mail-body">{m.message}</p>

              <div className="row">
                <button type="button" className="link-btn" onClick={() => toggleRead(m)}>
                  {m.isRead ? 'Mark as unread' : 'Mark as read'}
                </button>
                <button type="button" className="link-btn danger" onClick={() => remove(m)}>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
