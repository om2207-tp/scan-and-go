import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet } from 'react-router-dom';
import { adminToken } from '../../api.js';
import { useStore } from '../../context/StoreContext.jsx';
import BrandMark from '../../components/BrandMark.jsx';

export default function AdminLayout() {
  const { storeName } = useStore();
  const [loggedIn, setLoggedIn] = useState(() => Boolean(adminToken.get()));

  // api.js fires this when the token is rejected (expired)
  useEffect(() => {
    const onLogout = () => setLoggedIn(false);
    window.addEventListener('sg:admin-logout', onLogout);
    return () => window.removeEventListener('sg:admin-logout', onLogout);
  }, []);

  if (!loggedIn) return <Navigate to="/admin/login" replace />;

  function logout() {
    adminToken.clear();
    setLoggedIn(false);
  }

  return (
    <div className="admin">
      <header className="admin-bar">
        <div className="admin-bar-inner">
          <div className="brand">
            <BrandMark />
            <span className="brand-text">
              <span className="brand-name">{storeName}</span>
              <span className="brand-sub">Store admin</span>
            </span>
          </div>
          <nav className="admin-nav" aria-label="Admin">
            <NavLink end to="/admin">Dashboard</NavLink>
            <NavLink to="/admin/gate">Exit gate</NavLink>
            <NavLink to="/admin/orders">Orders</NavLink>
            <NavLink to="/admin/products">Products</NavLink>
          </nav>
          <button type="button" className="link-btn" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="admin-page">
        <Outlet />
      </main>
    </div>
  );
}
