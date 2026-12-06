import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, customerToken } from '../api.js';

const AuthContext = createContext({
  user: null,
  ready: false,
  login: async () => {},
  register: async () => {},
  logout: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('sg:customer-logout', onLogout);
    return () => window.removeEventListener('sg:customer-logout', onLogout);
  }, []);

  useEffect(() => {
    if (!customerToken.get()) {
      setReady(true);
      return;
    }
    api.auth
      .me()
      .then(setUser)
      .catch(() => {
        customerToken.clear();
        setUser(null);
      })
      .finally(() => setReady(true));
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      async login(phone, password) {
        const data = await api.auth.login(phone, password);
        customerToken.set(data.token);
        setUser(data.user);
      },
      async register(payload) {
        const data = await api.auth.register(payload);
        customerToken.set(data.token);
        setUser(data.user);
      },
      setSession(data) {
        customerToken.set(data.token);
        setUser(data.user);
      },
      logout() {
        customerToken.clear();
        setUser(null);
      },
    }),
    [user, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
