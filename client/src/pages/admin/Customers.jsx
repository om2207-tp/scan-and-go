import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { dateTime } from '../../utils/format.js';

export default function Customers() {
  const [customers, setCustomers] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin.customers().then(setCustomers).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert">{error}</div>;
  if (!customers) return <p className="loading">Loading…</p>;

  return (
    <>
      <h1>Customers</h1>
      {customers.length === 0 ? (
        <p className="muted">No customer accounts yet. Shoppers can create one from the login page.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Mobile</th>
                <th>Joined</th>
                <th className="num">Orders</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td className="mono">{c.phone}</td>
                  <td>{dateTime(c.createdAt)}</td>
                  <td className="num">{c.orderCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
