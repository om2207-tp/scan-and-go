import { useEffect, useState } from 'react';
import QtyStepper from './QtyStepper.jsx';
import { rupees } from '../utils/format.js';

/** Product details, laid out like a shelf price tag */
export default function ProductTag({ product, inCart, onAdd }) {
  const [qty, setQty] = useState(1);
  useEffect(() => setQty(1), [product.barcode]);

  const available = Math.max(0, Math.min(product.stock, 99) - inCart);
  const savings = product.mrp > product.price ? product.mrp - product.price : 0;
  const lineTotal = (Math.round(product.price * 100) * qty) / 100;

  let stockText = 'In stock';
  let stockClass = 'stock ok';
  if (product.stock <= 0) {
    stockText = 'Out of stock';
    stockClass = 'stock out';
  } else if (product.stock <= 5) {
    stockText = `Only ${product.stock} left`;
    stockClass = 'stock low';
  }

  return (
    <article className="tag" aria-live="polite">
      <div className="tag-meta">
        <span>{product.brand || 'Unbranded'}</span>
        <span>{product.category}</span>
      </div>

      <h2 className="tag-name">{product.name}</h2>
      {product.unit && <p className="tag-unit">{product.unit}</p>}

      <div className="tag-price-row">
        <span className="tag-price">{rupees(product.price)}</span>
        {savings > 0 && (
          <span className="tag-mrp">
            MRP <s>{rupees(product.mrp)}</s>
          </span>
        )}
        {savings > 0 && <span className="tag-save">Save {rupees(savings)}</span>}
      </div>
      <p className="tag-fine">
        Inclusive of all taxes{product.gstRate ? ` (GST ${product.gstRate}%)` : ''}. Barcode{' '}
        <span className="mono">{product.barcode}</span>
      </p>

      {product.description && <p className="tag-desc">{product.description}</p>}

      <p className={stockClass}>
        {stockText}
        {inCart > 0 && <span className="in-cart">You have {inCart} in your cart.</span>}
      </p>

      {available > 0 ? (
        <div className="tag-actions">
          <QtyStepper value={qty} min={1} max={available} onChange={setQty} />
          <button type="button" className="btn btn-primary btn-grow" onClick={() => onAdd(qty)}>
            <span>Add to cart</span>
            <span className="btn-amount">{rupees(lineTotal)}</span>
          </button>
        </div>
      ) : (
        product.stock > 0 && <p className="muted">All available stock is already in your cart.</p>
      )}
    </article>
  );
}
