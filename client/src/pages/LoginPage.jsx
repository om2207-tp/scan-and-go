import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api, adminToken } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import BrandMark from '../components/BrandMark.jsx';

export default function LoginPage({ defaultTab = 'customer' }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { storeName } = useStore();
  const { user, login, setSession } = useAuth();
  const tab = params.get('tab') === 'staff' ? 'staff' : defaultTab === 'staff' ? 'staff' : 'customer';

  const [mode, setMode] = useState('password'); // 'password' | 'otp' | 'reset'
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (tab === 'customer' && user) return <Navigate to="/" replace />;
  if (tab === 'staff' && adminToken.get()) return <Navigate to="/admin" replace />;

  async function sendOtp() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await api.auth.requestOtp(phone);
      setOtpSent(true);
      setNotice(res.message);
      if (res.otp) setOtp(res.otp);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (tab === 'staff') {
        const { token } = await api.admin.login(username, password);
        adminToken.set(token);
        navigate('/admin', { replace: true });
        return;
      }

      if (mode === 'otp') {
        const data = await api.auth.verifyOtp(phone, otp);
        setSession(data);
        navigate('/', { replace: true });
        return;
      }

      if (mode === 'reset') {
        const data = await api.auth.resetPassword(phone, otp, password);
        setSession(data);
        navigate('/', { replace: true });
        return;
      }

      await login(phone, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setNotice('');
    setOtpSent(false);
    setOtp('');
  }

  return (
    <main className="login">
      <form className="login-card form" onSubmit={onSubmit}>
        <div className="brand">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">Scan &amp; Go</span>
            <span className="brand-sub">{tab === 'staff' ? 'Store admin' : storeName}</span>
          </span>
        </div>

        <div className="segmented login-tabs" role="tablist" aria-label="Login type">
          <Link role="tab" aria-selected={tab === 'customer'} className={tab === 'customer' ? 'active' : ''} to="/login">
            Customer
          </Link>
          <Link role="tab" aria-selected={tab === 'staff'} className={tab === 'staff' ? 'active' : ''} to="/login?tab=staff">
            Staff
          </Link>
        </div>

        {tab === 'staff' ? (
          <div className="field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
          </div>
        ) : (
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
                pattern={mode === 'otp' ? '[0-9]{10}' : '[6-9][0-9]{9}'}
                title="10-digit mobile number"
                autoFocus
              />
            </div>
          </div>
        )}

        {tab === 'customer' && mode !== 'password' && (
          <div className="field">
            <label htmlFor="otp">6-digit OTP</label>
            <div className="coupon-row">
              <input
                id="otp"
                className="input mono"
                inputMode="numeric"
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                pattern="[0-9]{6}"
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={sendOtp}
                disabled={busy || !/^\d{10}$/.test(phone)}
              >
                {otpSent ? 'Resend' : 'Send OTP'}
              </button>
            </div>
          </div>
        )}

        {(tab === 'staff' || mode === 'password' || mode === 'reset') && (
          <div className="field">
            <label htmlFor="password">{mode === 'reset' ? 'New password' : 'Password'}</label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'reset' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'reset' ? 6 : undefined}
            />
          </div>
        )}

        {notice && <div className="notice" role="status">{notice}</div>}
        {error && <div className="alert" role="alert">{error}</div>}

        <button className="btn btn-primary btn-wide" disabled={busy}>
          {busy
            ? 'Please wait…'
            : mode === 'otp'
              ? 'Verify OTP & Log in'
              : mode === 'reset'
                ? 'Reset Password & Log in'
                : 'Log in'}
        </button>

        {tab === 'customer' ? (
          <>
            <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.875rem' }}>
              {mode !== 'otp' ? (
                <button type="button" className="link-btn" onClick={() => switchMode('otp')}>
                  Log in with OTP
                </button>
              ) : (
                <button type="button" className="link-btn" onClick={() => switchMode('password')}>
                  Use password
                </button>
              )}
              {mode !== 'reset' ? (
                <button type="button" className="link-btn" onClick={() => switchMode('reset')}>
                  Forgot password?
                </button>
              ) : (
                <button type="button" className="link-btn" onClick={() => switchMode('password')}>
                  Back to login
                </button>
              )}
            </div>
            <p className="muted center">
              New here? <Link to="/register">Create an account</Link>
            </p>
          </>
        ) : (
          <p className="muted center">Authorized store staff only.</p>
        )}

        <Link to="/" className="muted center">
          Continue as guest
        </Link>
      </form>
    </main>
  );
}
