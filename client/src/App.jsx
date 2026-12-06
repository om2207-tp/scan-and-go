import { useEffect } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { api } from './api.js';
import Header from './components/Header.jsx';
import ShopPage from './pages/ShopPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import PayPage from './pages/PayPage.jsx';
import PassPage from './pages/PassPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import Gate from './pages/admin/Gate.jsx';
import Security from './pages/admin/Security.jsx';
import Orders from './pages/admin/Orders.jsx';
import Products from './pages/admin/Products.jsx';
import Coupons from './pages/admin/Coupons.jsx';
import Mails from './pages/admin/Mails.jsx';
import Traffic from './pages/admin/Traffic.jsx';
import Customers from './pages/admin/Customers.jsx';
import Settings from './pages/admin/Settings.jsx';

function CustomerLayout({ children }) {
  return (
    <>
      <Header />
      <main className="page">{children}</main>
    </>
  );
}

function NotFound() {
  return (
    <CustomerLayout>
      <div className="empty">
        <h1>Page not found</h1>
        <p>This link doesn't lead anywhere.</p>
        <Link className="btn btn-primary" to="/">Go to scanning</Link>
      </div>
    </CustomerLayout>
  );
}

function getVisitorId() {
  let id = localStorage.getItem('sg_visitor_id');
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
    localStorage.setItem('sg_visitor_id', id);
  }
  return id;
}

export default function App() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith('/admin')) return;
    api.trackVisit(getVisitorId(), location.pathname, window.innerWidth).catch(() => {});
  }, [location.pathname]);

  return (
    <Routes>
      <Route path="/" element={<CustomerLayout><ShopPage /></CustomerLayout>} />
      <Route path="/cart" element={<CustomerLayout><CartPage /></CustomerLayout>} />
      <Route path="/checkout" element={<CustomerLayout><CheckoutPage /></CustomerLayout>} />
      <Route path="/pay/:id" element={<CustomerLayout><PayPage /></CustomerLayout>} />
      <Route path="/pass/:id" element={<CustomerLayout><PassPage /></CustomerLayout>} />
      <Route path="/orders" element={<CustomerLayout><OrdersPage /></CustomerLayout>} />
      <Route path="/about" element={<CustomerLayout><AboutPage /></CustomerLayout>} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route path="/admin/login" element={<LoginPage defaultTab="staff" />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="gate" element={<Gate />} />
        <Route path="security" element={<Security />} />
        <Route path="orders" element={<Orders />} />
        <Route path="products" element={<Products />} />
        <Route path="coupons" element={<Coupons />} />
        <Route path="mails" element={<Mails />} />
        <Route path="traffic" element={<Traffic />} />
        <Route path="customers" element={<Customers />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
