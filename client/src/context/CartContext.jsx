import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cartTotals } from '../utils/format.js';
import { api } from '../api.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);
const KEY = 'sg_cart';
const MAX_QTY = 99;

function loadCart() {
  try {
    const items = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

const limitFor = (product) => Math.max(0, Math.min(product.stock ?? MAX_QTY, MAX_QTY));

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState(loadCart); // [{ product, qty }]
  const syncedUserRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
    if (user && syncedUserRef.current === user.id) {
      api.auth
        .saveCart(items.map((i) => ({ barcode: i.product.barcode, qty: i.qty })))
        .catch(() => {});
    }
  }, [items, user]);

  useEffect(() => {
    if (!user) {
      syncedUserRef.current = null;
      return;
    }
    let active = true;
    api.auth
      .getCart()
      .then((remote) => {
        if (!active) return;
        syncedUserRef.current = user.id;
        if (Array.isArray(remote) && remote.length > 0) {
          setItems((local) => {
            if (local.length === 0) return remote;
            const merged = new Map(remote.map((i) => [i.product.barcode, i]));
            for (const li of local) {
              const ex = merged.get(li.product.barcode);
              merged.set(li.product.barcode, ex ? { product: li.product, qty: Math.max(ex.qty, li.qty) } : li);
            }
            return Array.from(merged.values());
          });
        }
      })
      .catch(() => {
        syncedUserRef.current = user.id;
      });
    return () => {
      active = false;
    };
  }, [user]);

  const add = useCallback((product, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product.barcode === product.barcode);
      const newQty = Math.min((existing?.qty || 0) + qty, limitFor(product));
      if (newQty <= 0) return prev;
      if (existing) {
        return prev.map((i) => (i.product.barcode === product.barcode ? { product, qty: newQty } : i));
      }
      return [...prev, { product, qty: newQty }];
    });
  }, []);

  const setQty = useCallback((barcode, qty) => {
    setItems((prev) =>
      qty <= 0
        ? prev.filter((i) => i.product.barcode !== barcode)
        : prev.map((i) => (i.product.barcode === barcode ? { ...i, qty: Math.min(qty, limitFor(i.product)) } : i))
    );
  }, []);

  const remove = useCallback((barcode) => setItems((prev) => prev.filter((i) => i.product.barcode !== barcode)), []);
  const clear = useCallback(() => setItems([]), []);
  const qtyOf = useCallback((barcode) => items.find((i) => i.product.barcode === barcode)?.qty || 0, [items]);

  const value = useMemo(
    () => ({ items, totals: cartTotals(items), add, setQty, remove, clear, qtyOf, limitFor }),
    [items, add, setQty, remove, clear, qtyOf]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
