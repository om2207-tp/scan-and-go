import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { rupees } from '../../utils/format.js';
import ProductForm from './ProductForm.jsx';

export default function Products() {
  const [products, setProducts] = useState(null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback((term) => {
    api.admin
      .products(term)
      .then(setProducts)
      .catch((err) => setError(err.message));
  }, []);

  // Search as you type, with a short delay
  useEffect(() => {
    const timer = setTimeout(() => load(search.trim()), search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [search, load]);

  const categories = useMemo(
    () => [...new Set((products || []).map((p) => p.category).filter(Boolean))].sort(),
    [products]
  );

  function saved(product) {
    setNotice(editing === 'new' ? `Added ${product.name}.` : `Saved ${product.name}.`);
    setEditing(null);
    load(search.trim());
  }

  async function remove(product) {
    if (!window.confirm(`Delete ${product.name}? Old bills keep their copy of it.`)) return;
    try {
      await api.admin.deleteProduct(product._id);
      setNotice(`Deleted ${product.name}.`);
      load(search.trim());
    } catch (err) {
      setError(err.message);
    }
  }

  async function importCsv(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) throw new Error('CSV must have a header row and at least one product row.');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim());
        const obj = {};
        headers.forEach((h, idx) => {
          obj[h] = cols[idx];
        });
        return {
          barcode: obj.barcode,
          name: obj.name,
          brand: obj.brand || '',
          category: obj.category || 'General',
          unit: obj.unit || '',
          price: Number(obj.price),
          mrp: obj.mrp ? Number(obj.mrp) : undefined,
          gstRate: obj.gstrate ? Number(obj.gstrate) : 5,
          stock: obj.stock ? Number(obj.stock) : 20,
          weightGrams: obj.weightgrams ? Number(obj.weightgrams) : 250,
          isActive: true,
        };
      });
      const res = await api.admin.bulkProducts(rows);
      setNotice(`Imported / updated ${res.imported} products from CSV.`);
      load(search.trim());
    } catch (err) {
      setError(err.message);
    }
  }

  function exportCsv() {
    if (!products?.length) return;
    const cols = ['barcode', 'name', 'brand', 'category', 'unit', 'price', 'mrp', 'gstRate', 'stock', 'weightGrams'];
    const csv = [
      cols.join(','),
      ...products.map((p) => cols.map((c) => String(p[c] ?? '').replace(/,/g, ' ')).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'products.csv';
    a.click();
  }

  return (
    <>
      <div className="page-head">
        <h1>Products</h1>
        {!editing && (
          <div className="row">
            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
              Import CSV
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={importCsv} />
            </label>
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={!products?.length}>
              Export CSV
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setNotice('');
                setEditing('new');
              }}
            >
              Add product
            </button>
          </div>
        )}
      </div>

      {editing && (
        <ProductForm
          key={editing === 'new' ? 'new' : editing._id}
          product={editing === 'new' ? null : editing}
          categories={categories}
          onSaved={saved}
          onCancel={() => setEditing(null)}
        />
      )}

      {notice && <div className="notice">{notice}</div>}
      {error && <div className="alert">{error}</div>}

      <div className="toolbar">
        <input
          className="input search-wide"
          placeholder="Search by name, brand, category or barcode"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search products"
        />
      </div>

      {!products ? (
        <p className="loading">Loading…</p>
      ) : products.length === 0 ? (
        <p className="muted">{search ? 'No products match your search.' : 'No products yet. Add your first one.'}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Barcode</th>
                <th>Product</th>
                <th>Category</th>
                <th className="num">Price</th>
                <th className="num">MRP</th>
                <th className="num">GST</th>
                <th className="num">Stock</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id} className={p.isActive ? '' : 'inactive'}>
                  <td className="mono">{p.barcode}</td>
                  <td>
                    {p.name} <span className="muted">{p.unit}</span>
                    <div className="muted">
                      {p.brand}
                      {!p.isActive && ' (hidden from customers)'}
                    </div>
                  </td>
                  <td>{p.category}</td>
                  <td className="num">{rupees(p.price)}</td>
                  <td className="num">{p.mrp ? rupees(p.mrp) : <span className="muted">None</span>}</td>
                  <td className="num">{p.gstRate}%</td>
                  <td className={`num ${p.stock === 0 ? 'text-stop' : p.stock <= 5 ? 'text-warn' : ''}`}>{p.stock}</td>
                  <td className="actions">
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => {
                        setNotice('');
                        setEditing(p);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" className="link-btn danger" onClick={() => remove(p)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
