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
    <div className="admin admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <div className="brand">
            <BrandMark />
            <span className="brand-text">
              <span className="brand-name">Scan &amp; Go</span>
              <span className="brand-sub">{storeName} · Admin</span>
            </span>
          </div>
        </div>

        <nav className="admin-side-nav" aria-label="Admin">
          <span className="admin-nav-group">OVERVIEW</span>
          <NavLink end to="/admin">Dashboard</NavLink>
          <NavLink to="/admin/gate">Exit gate</NavLink>
          <NavLink to="/admin/security">Security</NavLink>
          <NavLink to="/admin/orders">Orders</NavLink>

          <span className="admin-nav-group">CATALOG &amp; CRM</span>
          <NavLink to="/admin/products">Products</NavLink>
          <NavLink to="/admin/coupons">Coupons</NavLink>
          <NavLink to="/admin/mails">Mails</NavLink>
          <NavLink to="/admin/traffic">Traffic</NavLink>
          <NavLink to="/admin/customers">Customers</NavLink>
          <NavLink to="/admin/settings">Settings</NavLink>
        </nav>

        <div className="admin-sidebar-foot">
          <NavLink to="/" className="admin-side-link">View Store</NavLink>
          <button type="button" className="admin-side-logout" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-welcome">Welcome back, Admin</span>
            <span className="muted">Store operations &amp; live analytics</span>
          </div>
          <NavLink to="/admin/gate" className="btn btn-primary btn-sm">
            Open Exit Gate
          </NavLink>
        </header>

        <main className="admin-page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
