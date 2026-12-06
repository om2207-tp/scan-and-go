import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import BrandMark from '../components/BrandMark.jsx';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { storeName } = useStore();
  const { user, register } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register({ name, phone, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form className="login-card form" onSubmit={onSubmit}>
        <div className="brand">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">Scan &amp; Go</span>
            <span className="brand-sub">Create your account</span>
          </span>
        </div>

        <div className="field">
          <label htmlFor="name">Your name</label>
          <input
            id="name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            autoFocus
            required
            minLength={2}
            maxLength={60}
          />
        </div>

        <div className="field">
          <label htmlFor="phone">Mobile number</label>
          <div className="input-prefix">
            <span>+91</span>
            <input
              id="phone"
              className="input"
              inputMode="tel"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              required
              pattern="[6-9][0-9]{9}"
              title="10-digit Indian mobile number"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
            minLength={6}
          />
        </div>

        {error && <div className="alert" role="alert">{error}</div>}

        <button className="btn btn-primary btn-wide" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>

        <p className="muted center">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
        <Link to="/" className="muted center">
          Continue as guest
        </Link>
      </form>
    </main>
  );
}
