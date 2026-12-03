import { Routes, Route, Link } from 'react-router-dom';
import Header from './components/Header.jsx';
import ShopPage from './pages/ShopPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import PayPage from './pages/PayPage.jsx';
import PassPage from './pages/PassPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import AdminLogin from './pages/admin/AdminLogin.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import Gate from './pages/admin/Gate.jsx';
import Orders from './pages/admin/Orders.jsx';
import Products from './pages/admin/Products.jsx';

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

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<CustomerLayout><ShopPage /></CustomerLayout>} />
      <Route path="/cart" element={<CustomerLayout><CartPage /></CustomerLayout>} />
      <Route path="/checkout" element={<CustomerLayout><CheckoutPage /></CustomerLayout>} />
      <Route path="/pay/:id" element={<CustomerLayout><PayPage /></CustomerLayout>} />
      <Route path="/pass/:id" element={<CustomerLayout><PassPage /></CustomerLayout>} />
      <Route path="/orders" element={<CustomerLayout><OrdersPage /></CustomerLayout>} />

      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="gate" element={<Gate />} />
        <Route path="orders" element={<Orders />} />
        <Route path="products" element={<Products />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
