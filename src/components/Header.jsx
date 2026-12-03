import { Link, NavLink } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import BrandMark from './BrandMark.jsx';

export default function Header() {
  const { storeName } = useStore();
  const { totals } = useCart();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/" className="brand">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">{storeName}</span>
            <span className="brand-sub">Scan & Go</span>
          </span>
        </Link>
        <nav className="topnav" aria-label="Main">
          <NavLink to="/orders">My orders</NavLink>
          <NavLink to="/cart" className="cart-link">
            Cart
            <span className="cart-count" aria-label={`${totals.count} items`}>{totals.count}</span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
