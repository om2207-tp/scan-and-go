import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, adminToken } from '../../api.js';
import { useStore } from '../../context/StoreContext.jsx';
import BrandMark from '../../components/BrandMark.jsx';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { storeName } = useStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (adminToken.get()) return <Navigate to="/admin" replace />;

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } = await api.admin.login(username, password);
      adminToken.set(token);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form className="login-card form" onSubmit={login}>
        <div className="brand">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">{storeName}</span>
            <span className="brand-sub">Store admin</span>
          </span>
        </div>
        <div className="field">
          <label htmlFor="username">Username</label>
          <input id="username" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        {error && <div className="alert" role="alert">{error}</div>}
        <button className="btn btn-primary btn-wide" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        <Link to="/" className="muted center">Back to the shop</Link>
      </form>
    </main>
  );
}
