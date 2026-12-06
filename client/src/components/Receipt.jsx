import { rupees } from '../utils/format.js';

/** Thermal-paper style bill */
export default function Receipt({ title, meta, lines, totals, children, animate = false }) {
  return (
    <div className={`receipt${animate ? ' receipt-print' : ''}`}>
      <div className="receipt-head">
        <div className="receipt-store">{title}</div>
        {meta && <div className="receipt-meta">{meta}</div>}
      </div>

      <ul className="receipt-lines">
        {lines.map((line) => (
          <li key={line.barcode}>
            <div className="rl-name">
              {line.name}
              {line.unit && <span> {line.unit}</span>}
            </div>
            <div className="rl-calc">
              <span>
                {line.qty} x {rupees(line.price)}
              </span>
              <span>{rupees(line.lineTotal)}</span>
            </div>
          </li>
        ))}
      </ul>

      <dl className="receipt-totals">
        {totals.savings > 0 && (
          <>
            <dt>MRP total</dt>
            <dd>{rupees(totals.mrpTotal)}</dd>
            <dt>You saved</dt>
            <dd>-{rupees(totals.savings)}</dd>
          </>
        )}
        {totals.couponDiscount > 0 && (
          <>
            <dt>Coupon{totals.couponCode ? ` (${totals.couponCode})` : ''}</dt>
            <dd>-{rupees(totals.couponDiscount)}</dd>
          </>
        )}
        <dt>GST included</dt>
        <dd>{rupees(totals.gstAmount)}</dd>
        <dt className="grand">Total</dt>
        <dd className="grand">{rupees(totals.grandTotal)}</dd>
      </dl>

      {children}
    </div>
  );
}
