import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import QtyStepper from '../components/QtyStepper.jsx';
import { rupees } from '../utils/format.js';

export default function CartPage() {
  const { items, totals, setQty, remove, clear, limitFor } = useCart();

  if (!items.length) {
    return (
      <div className="empty">
        <h1>Your cart is empty</h1>
        <p>Enter a barcode to add your first item.</p>
        <Link className="btn btn-primary" to="/">Add items</Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <h1>Your cart</h1>
        <button
          type="button"
          className="link-btn danger"
          onClick={() => window.confirm('Remove all items from your cart?') && clear()}
        >
          Empty cart
        </button>
      </div>

      <ul className="cart-list">
        {items.map(({ product, qty }) => (
          <li key={product.barcode} className="cart-item">
            <div className="ci-info">
              <div className="ci-name">{product.name}</div>
              <div className="ci-sub">
                {product.unit && `${product.unit}, `}
                {rupees(product.price)} each
              </div>
              <button type="button" className="link-btn danger" onClick={() => remove(product.barcode)}>
                Remove
              </button>
            </div>
            <div className="ci-controls">
              <QtyStepper
                value={qty}
                min={1}
                max={limitFor(product)}
                onChange={(q) => setQty(product.barcode, q)}
                label={`Quantity of ${product.name}`}
              />
              <div className="ci-total">{rupees((Math.round(product.price * 100) * qty) / 100)}</div>
            </div>
          </li>
        ))}
      </ul>

      <dl className="summary">
        <dt>Items</dt>
        <dd>{totals.count}</dd>
        {totals.savings > 0 && (
          <>
            <dt>MRP total</dt>
            <dd>{rupees(totals.mrpTotal)}</dd>
            <dt>You save</dt>
            <dd className="save-text">{rupees(totals.savings)}</dd>
          </>
        )}
        <dt>GST included</dt>
        <dd>{rupees(totals.gst)}</dd>
        <dt className="grand">To pay</dt>
        <dd className="grand">{rupees(totals.total)}</dd>
      </dl>

      <div className="stack">
        <Link className="btn btn-primary btn-wide" to="/checkout">Checkout</Link>
        <Link className="btn btn-ghost btn-wide" to="/">Add more items</Link>
      </div>
    </>
  );
}
