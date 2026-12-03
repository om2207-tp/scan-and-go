import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import BarcodeEntry from '../components/BarcodeEntry.jsx';
import ProductTag from '../components/ProductTag.jsx';
import CartBar from '../components/CartBar.jsx';

export default function ShopPage() {
  const { showSamples, error: storeError } = useStore();
  const cart = useCart();
  const inputRef = useRef(null);

  const [code, setCode] = useState('');
  const [product, setProduct] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [samples, setSamples] = useState([]);
  const [quickAdd, setQuickAdd] = useState(() => localStorage.getItem('sg_quick_add') === '1');

  useEffect(() => {
    if (showSamples) api.sampleProducts().then(setSamples).catch(() => setSamples([]));
  }, [showSamples]);

  useEffect(() => {
    localStorage.setItem('sg_quick_add', quickAdd ? '1' : '0');
  }, [quickAdd]);

  // Select the number so the next barcode simply replaces it
  const refocus = () =>
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });

  function addToCart(p, qty) {
    const room = cart.limitFor(p) - cart.qtyOf(p.barcode);
    if (room <= 0) {
      setNotice('');
      setError(p.stock <= 0 ? `${p.name} is out of stock.` : `All ${p.stock} ${p.name} in stock are already in your cart.`);
      return;
    }
    const added = Math.min(qty, room);
    cart.add(p, added);
    setError('');
    setNotice(`Added ${added} x ${p.name} ${p.unit} to your cart.`);
    refocus();
  }

  async function lookup(barcode) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const found = await api.productByBarcode(barcode);
      setProduct(found);
      if (quickAdd) addToCart(found, 1);
    } catch (err) {
      setProduct(null);
      setError(err.status === 404 ? `${err.message}. Check the number and try again.` : err.message);
    } finally {
      setBusy(false);
      refocus();
    }
  }

  return (
    <>
      <section className="scan-intro">
        <h1>Add items by barcode</h1>
        <p>Type the number printed under the barcode on the pack and press Enter. A USB barcode scanner works here too.</p>
      </section>

      {storeError && <div className="alert">{storeError}</div>}

      <BarcodeEntry value={code} onChange={setCode} onSubmit={lookup} busy={busy} inputRef={inputRef} />

      <label className="check">
        <input type="checkbox" checked={quickAdd} onChange={(e) => setQuickAdd(e.target.checked)} />
        Add to cart straight away (skip the product details)
      </label>

      {error && <div className="alert" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}

      {product && <ProductTag product={product} inCart={cart.qtyOf(product.barcode)} onAdd={(qty) => addToCart(product, qty)} />}

      {showSamples && samples.length > 0 && (
        <section className="samples">
          <h2>Try a sample barcode</h2>
          <p className="muted">Click one to try the app without typing.</p>
          <div className="chips">
            {samples.map((s) => (
              <button
                key={s.barcode}
                type="button"
                className="chip"
                onClick={() => {
                  setCode(s.barcode);
                  lookup(s.barcode);
                }}
              >
                <span className="mono">{s.barcode}</span>
                <span>
                  {s.name} {s.unit}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <CartBar />
    </>
  );
}
