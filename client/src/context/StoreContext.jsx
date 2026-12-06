import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api.js';

const StoreContext = createContext({ storeName: 'Scan & Go', showSamples: false });

export function StoreProvider({ children }) {
  const [store, setStore] = useState({ storeName: 'Scan & Go', showSamples: false, loaded: false });

  useEffect(() => {
    let cancelled = false;
    let timer;

    // Retry for a few seconds in case the server is still starting up
    const load = (attempt = 1) =>
      api
        .config()
        .then((cfg) => {
          if (cancelled) return;
          setStore({ ...cfg, loaded: true });
          document.title = `Scan & Go · ${cfg.storeName}`;
        })
        .catch((err) => {
          if (cancelled) return;
          if (attempt < 10) timer = setTimeout(() => load(attempt + 1), 1000);
          else setStore((s) => ({ ...s, loaded: true, error: err.message }));
        });

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
