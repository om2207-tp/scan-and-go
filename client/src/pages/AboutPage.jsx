import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import BrandMark from '../components/BrandMark.jsx';

export default function AboutPage() {
  const { storeName } = useStore();
  const { user } = useAuth();

  const [name, setName] = useState(() => user?.name || '');
  const [email, setEmail] = useState('');
  const [type, setType] = useState('REVIEW');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSent('');
    try {
      const res = await api.submitFeedback({ name, email, type, subject, message });
      setSent(res.message);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <section className="panel about-hero">
        <div className="brand">
          <BrandMark size={40} />
          <span className="brand-text">
            <span className="brand-name">Scan &amp; Go</span>
            <span className="brand-sub">{storeName} · Self-Checkout Platform</span>
          </span>
        </div>

        <h1>About Scan &amp; Go</h1>
        <p>
          <strong>Scan &amp; Go</strong> is a smart self-checkout web application built to help shoppers skip long
          billing queues. Scan any store or real-world product barcode using your keyboard, USB scanner, or phone
          camera, view full product details and real market prices, apply offer coupons, pay securely via UPI, and
          walk out with a verified digital exit pass.
        </p>

        <ul className="about-features">
          <li>
            <strong>Instant Barcode &amp; Camera Scan:</strong> Look up items from the store inventory or real-world
            product databases with ingredients, nutrition, and pricing.
          </li>
          <li>
            <strong>Smart Cart &amp; Offer Coupons:</strong> Track MRP savings, GST breakdown, and apply promotional
            coupon codes right at checkout.
          </li>
          <li>
            <strong>Digital Exit Pass:</strong> Receive a QR exit pass after payment for quick verification at the
            store gate.
          </li>
        </ul>

        <div className="about-credit">
          <BrandMark size={24} />
          <span>
            Branding &amp; Created by <strong>OM T. PANCHAL</strong>
          </span>
        </div>
      </section>

      <section className="panel">
        <h2>Send a Review or Complaint</h2>
        <p className="muted">Have feedback, a product issue, or a complaint? Send us a mail directly below.</p>

        <form className="form" onSubmit={onSubmit}>
          <div className="segmented" role="tablist" aria-label="Message type">
            <button
              type="button"
              role="tab"
              aria-selected={type === 'REVIEW'}
              className={type === 'REVIEW' ? 'active' : ''}
              onClick={() => setType('REVIEW')}
            >
              Review / Feedback
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={type === 'COMPLAINT'}
              className={type === 'COMPLAINT' ? 'active' : ''}
              onClick={() => setType('COMPLAINT')}
            >
              Complaint
            </button>
          </div>

          <div className="field">
            <label htmlFor="fb-name">Your name</label>
            <input
              id="fb-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={80}
            />
          </div>

          <div className="field">
            <label htmlFor="fb-email">Email address</label>
            <input
              id="fb-email"
              type="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="fb-subject">Subject</label>
            <input
              id="fb-subject"
              className="input"
              placeholder={type === 'COMPLAINT' ? 'Issue with product or billing' : 'Great shopping experience'}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={120}
            />
          </div>

          <div className="field">
            <label htmlFor="fb-msg">Message</label>
            <textarea
              id="fb-msg"
              rows={4}
              className="input"
              placeholder="Write your review or complaint here…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              minLength={5}
              maxLength={1500}
            />
          </div>

          {error && <div className="alert" role="alert">{error}</div>}
          {sent && <div className="notice" role="status">{sent}</div>}

          <button className="btn btn-primary btn-wide" disabled={busy}>
            {busy ? 'Sending…' : `Send ${type === 'COMPLAINT' ? 'complaint' : 'review'}`}
          </button>
        </form>
      </section>
    </div>
  );
}
