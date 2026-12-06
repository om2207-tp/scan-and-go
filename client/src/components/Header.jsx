import { Link, NavLink } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import BrandMark from './BrandMark.jsx';

export default function Header() {
  const { storeName } = useStore();
  const { totals } = useCart();
  const { user, logout } = useAuth();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/" className="brand">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">Scan &amp; Go</span>
            <span className="brand-sub">{storeName}</span>
          </span>
        </Link>
        <nav className="topnav" aria-label="Main">
          {user ? (
            <>
              <span className="topnav-user" title={user.phone}>
                {user.name.split(' ')[0]}
              </span>
              <button type="button" className="topnav-btn" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <NavLink to="/login">Log in</NavLink>
          )}
          <NavLink to="/orders">My orders</NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/cart" className="cart-link">
            Cart
            <span className="cart-count" aria-label={`${totals.count} items`}>{totals.count}</span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
