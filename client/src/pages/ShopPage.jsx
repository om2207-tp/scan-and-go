import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { rupees } from '../utils/format.js';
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
  const [catalog, setCatalog] = useState([]);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [catalogLimit, setCatalogLimit] = useState(8);
  const [quickAdd, setQuickAdd] = useState(() => localStorage.getItem('sg_quick_add') === '1');

  useEffect(() => {
    if (showSamples) api.sampleProducts().then(setSamples).catch(() => setSamples([]));
  }, [showSamples]);

  useEffect(() => {
    const t = setTimeout(() => {
      api.searchProducts(catalogQuery, '').then(setCatalog).catch(() => setCatalog([]));
    }, catalogQuery ? 180 : 0);
    return () => clearTimeout(t);
  }, [catalogQuery]);

  const categories = useMemo(() => {
    const set = new Set(catalog.map((p) => p.category).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [catalog]);

  const visibleCatalog = useMemo(() => {
    if (activeCategory === 'All') return catalog;
    return catalog.filter((p) => p.category === activeCategory);
  }, [catalog, activeCategory]);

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
      <section className="hero-banner">
        <div className="hero-copy">
          <span className="hero-pill">Instant Self-Checkout</span>
          <h1>Scan, pay &amp; walk out</h1>
          <p>Type any barcode, use a USB scanner, or tap Camera for live scanning with real-time prices.</p>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-card-float">
            <div className="hero-card-bar" />
            <div className="hero-card-lines">
              <span />
              <span />
            </div>
            <div className="hero-laser" />
          </div>
        </div>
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

      <section className="catalog-section">
        <div className="catalog-head">
          <div>
            <h2>Browse store catalog</h2>
            <p className="muted">Search by name or category if a barcode is damaged.</p>
          </div>
          <input
            type="search"
            className="input catalog-search"
            placeholder="Search milk, bread, coffee…"
            value={catalogQuery}
            onChange={(e) => setCatalogQuery(e.target.value)}
            aria-label="Search store catalog"
          />
        </div>

        {categories.length > 1 && (
          <div className="cat-pills" role="tablist" aria-label="Product categories">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat}
                className={`cat-pill${activeCategory === cat ? ' active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {visibleCatalog.length === 0 ? (
          <p className="muted">No matching products found.</p>
        ) : (
          <div className="catalog-grid">
            {visibleCatalog.slice(0, catalogLimit).map((item) => {
              const inCart = cart.qtyOf(item.barcode);
              const outOfStock = item.stock <= 0;
              return (
                <article key={item._id || item.barcode} className="catalog-card">
                  {item.imageUrl && (
                    <div className="catalog-thumb-wrap">
                      <img className="catalog-thumb" src={item.imageUrl} alt={item.name} loading="lazy" />
                    </div>
                  )}
                  <div className="catalog-card-top">
                    <span className="catalog-cat">{item.category || 'Grocery'}</span>
                    {item.mrp && item.mrp > item.price && (
                      <span className="catalog-save">Save {rupees(item.mrp - item.price)}</span>
                    )}
                  </div>
                  <h3 className="catalog-title">
                    <button
                      type="button"
                      className="catalog-title-btn"
                      onClick={() => {
                        setProduct(item);
                        setCode(item.barcode);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      {item.name}
                    </button>
                  </h3>
                  <p className="catalog-unit">
                    {item.brand ? `${item.brand} · ` : ''}
                    {item.unit}
                  </p>
                  <div className="catalog-foot">
                    <div>
                      <span className="catalog-price">{rupees(item.price)}</span>
                      {item.mrp && item.mrp > item.price && (
                        <s className="catalog-mrp">{rupees(item.mrp)}</s>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={outOfStock}
                      onClick={() => {
                        setProduct(item);
                        setCode(item.barcode);
                        addToCart(item, 1);
                      }}
                    >
                      {outOfStock ? 'Out' : inCart > 0 ? `+ Add (${inCart})` : '+ Add'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {visibleCatalog.length > catalogLimit && (
          <div className="center" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setCatalogLimit((n) => n + 12)}
            >
              Show more ({visibleCatalog.length - catalogLimit} remaining)
            </button>
          </div>
        )}
      </section>

      <CartBar />
    </>
  );
}
