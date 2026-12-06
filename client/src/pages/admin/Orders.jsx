import { Fragment, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import { dateTime, rupees, STATUS_LABEL } from '../../utils/format.js';

const FILTERS = ['', 'PENDING_PAYMENT', 'PAID', 'COMPLETED', 'CANCELLED'];

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api.admin
      .orders({ status, search: query })
      .then(setOrders)
      .catch((err) => setError(err.message));
  }, [status, query]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <h1>Orders</h1>

      <div className="toolbar">
        <div className="segmented" role="tablist" aria-label="Filter by status">
          {FILTERS.map((s) => (
            <button
              key={s || 'all'}
              type="button"
              role="tab"
              aria-selected={status === s}
              className={status === s ? 'active' : ''}
              onClick={() => setParams(s ? { status: s } : {})}
            >
              {s ? STATUS_LABEL[s] : 'All'}
            </button>
          ))}
        </div>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
          }}
        >
          <input
            className="input"
            placeholder="Order code, mobile or transaction"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (!e.target.value) setQuery('');
            }}
            aria-label="Search orders"
          />
          <button className="btn btn-ghost">Search</button>
        </form>
      </div>

      {error && <div className="alert">{error}</div>}
      {!orders ? (
        <p className="loading">Loading…</p>
      ) : orders.length === 0 ? (
        <p className="muted">No orders match. Try another filter.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Placed</th>
                <th>Customer</th>
                <th className="num">Items</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th>Transaction</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <Fragment key={o._id}>
                  <tr className="clickable" onClick={() => setOpen(open === o._id ? null : o._id)}>
                    <td className="mono">
                      <button type="button" className="link-btn" aria-expanded={open === o._id}>
                        {o.orderNo}
                      </button>
                    </td>
                    <td>{dateTime(o.createdAt)}</td>
                    <td>
                      {o.customer?.name}
                      <div className="muted">{o.customer?.phone}</div>
                    </td>
                    <td className="num">{o.itemCount}</td>
                    <td className="num">{rupees(o.totals.grandTotal)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td>
                      {o.payment?.transactionId ? (
                        <span className="mono">{o.payment.transactionId}</span>
                      ) : (
                        <span className="muted">Not paid</span>
                      )}
                    </td>
                  </tr>
                  {open === o._id && (
                    <tr className="detail-row">
                      <td colSpan={7}>
                        <ul className="detail-items">
                          {o.items.map((i) => (
                            <li key={i.barcode}>
                              <span>
                                {i.qty} x {i.name} <span className="muted">{i.unit}</span>
                              </span>
                              <span className="mono muted">{i.barcode}</span>
                              <span>{rupees(i.lineTotal)}</span>
                            </li>
                          ))}
                        </ul>
                        {o.exitVerifiedAt && <p className="muted">Exited at {dateTime(o.exitVerifiedAt)}</p>}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
