import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { rupees } from '../utils/format.js';

export default function CartBar() {
  const { totals } = useCart();
  if (!totals.count) return null;

  return (
    <div className="cartbar">
      <div className="cartbar-inner">
        <div className="cartbar-total">
          <strong>{rupees(totals.total)}</strong>
          <span>
            {totals.count} {totals.count === 1 ? 'item' : 'items'} in cart
          </span>
        </div>
        <Link className="btn btn-primary" to="/cart">
          View cart
        </Link>
      </div>
    </div>
  );
}
