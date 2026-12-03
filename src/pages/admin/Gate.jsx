import { useRef, useState } from 'react';
import { api } from '../../api.js';
import { maskPhone, rupees, timeOnly, dateTime } from '../../utils/format.js';

function Verdict({ order, justAllowed }) {
  if (order.status === 'PAID') {
    return (
      <div className="verdict verdict-go">
        <strong>Valid pass</strong>
        <span>
          Paid {rupees(order.totals.grandTotal)} for {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'} at{' '}
          {timeOnly(order.payment.paidAt)}
        </span>
      </div>
    );
  }
  if (order.status === 'COMPLETED') {
    return justAllowed ? (
      <div className="verdict verdict-go">
        <strong>Exit allowed</strong>
        <span>Recorded at {timeOnly(order.exitVerifiedAt)}. Ready for the next customer.</span>
      </div>
    ) : (
      <div className="verdict verdict-stop">
        <strong>Pass already used</strong>
        <span>This customer exited on {dateTime(order.exitVerifiedAt)}. Don't let it through again.</span>
      </div>
    );
  }
  if (order.status === 'PENDING_PAYMENT') {
    return (
      <div className="verdict verdict-stop">
        <strong>Not paid</strong>
        <span>Ask the customer to finish the payment in the app.</span>
      </div>
    );
  }
  return (
    <div className="verdict verdict-stop">
      <strong>Order cancelled</strong>
      <span>This order was cancelled and never paid.</span>
    </div>
  );
}

export default function Gate() {
  const inputRef = useRef(null);
  const [code, setCode] = useState('');
  const [order, setOrder] = useState(null);
  const [justAllowed, setJustAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function check(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setOrder(null);
    setJustAllowed(false);
    try {
      setOrder(await api.admin.orderByCode(code));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function allowExit() {
    setBusy(true);
    setError('');
    try {
      setOrder(await api.admin.allowExit(order._id));
      setJustAllowed(true);
      setCode('');
      inputRef.current?.focus();
    } catch (err) {
      setError(err.message);
      if (err.data?.order) setOrder(err.data.order);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gate">
      <h1>Exit gate</h1>
      <p className="muted">Type the code from the customer's exit pass.</p>

      <form className="gate-form" onSubmit={check}>
        <label htmlFor="code" className="sr-only">Exit pass code</label>
        <input
          id="code"
          ref={inputRef}
          className="input gate-input mono"
          placeholder="SG7K2PQX"
          autoFocus
          autoComplete="off"
          spellCheck="false"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
        />
        <button className="btn btn-primary" disabled={busy || code.length < 4}>
          Check pass
        </button>
      </form>

      {error && <div className="alert" role="alert">{error}</div>}

      {order && (
        <section className="gate-result">
          <Verdict order={order} justAllowed={justAllowed} />

          {order.status === 'PAID' && (
            <button type="button" className="btn btn-primary btn-wide btn-lg" onClick={allowExit} disabled={busy}>
              Allow exit
            </button>
          )}

          <div className="gate-details">
            <div>
              <h2>Items to check in the bag</h2>
              <ul className="bag-list">
                {order.items.map((i) => (
                  <li key={i.barcode}>
                    <span className="bag-qty">{i.qty}</span>
                    <span>
                      {i.name} <span className="muted">{i.unit}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <dl className="kv">
              <dt>Code</dt>
              <dd className="mono">{order.orderNo}</dd>
              <dt>Customer</dt>
              <dd>
                {order.customer?.name}, {maskPhone(order.customer?.phone)}
              </dd>
              {order.payment?.transactionId && (
                <>
                  <dt>Transaction</dt>
                  <dd className="mono">{order.payment.transactionId}</dd>
                </>
              )}
            </dl>
          </div>
        </section>
      )}
    </div>
  );
}
