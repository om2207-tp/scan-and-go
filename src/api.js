const BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'sg_admin_token';

export const adminToken = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request(path, { method = 'GET', body, admin = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (admin && adminToken.get()) headers.Authorization = `Bearer ${adminToken.get()}`;

  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Can't reach the server. Make sure the backend is running.", 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && admin) {
      adminToken.clear();
      window.dispatchEvent(new Event('sg:admin-logout'));
    }
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

const q = (params) => new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();

export const api = {
  config: () => request('/config'),
  productByBarcode: (barcode) => request(`/products/barcode/${encodeURIComponent(barcode)}`),
  sampleProducts: () => request('/products/samples'),

  createOrder: (payload) => request('/orders', { method: 'POST', body: payload }),
  getOrder: (id) => request(`/orders/${id}`),
  payOrder: (id) => request(`/orders/${id}/pay`, { method: 'POST', body: {} }),
  cancelOrder: (id) => request(`/orders/${id}/cancel`, { method: 'POST', body: {} }),

  admin: {
    login: (username, password) => request('/admin/login', { method: 'POST', body: { username, password } }),
    stats: () => request('/admin/stats', { admin: true }),

    products: (search = '') => request(`/products?${q({ q: search })}`, { admin: true }),
    createProduct: (data) => request('/products', { method: 'POST', body: data, admin: true }),
    updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: data, admin: true }),
    deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE', admin: true }),

    orders: ({ status, search } = {}) => request(`/admin/orders?${q({ status, q: search })}`, { admin: true }),
    orderByCode: (code) => request(`/admin/orders/code/${encodeURIComponent(code)}`, { admin: true }),
    allowExit: (id) => request(`/admin/orders/${id}/exit`, { method: 'POST', admin: true }),
  },
};
