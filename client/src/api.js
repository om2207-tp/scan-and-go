const BASE = import.meta.env.VITE_API_URL || '/api';
const ADMIN_TOKEN_KEY = 'sg_admin_token';
const CUSTOMER_TOKEN_KEY = 'sg_customer_token';

export const adminToken = {
  get: () => localStorage.getItem(ADMIN_TOKEN_KEY),
  set: (token) => localStorage.setItem(ADMIN_TOKEN_KEY, token),
  clear: () => localStorage.removeItem(ADMIN_TOKEN_KEY),
};

export const customerToken = {
  get: () => localStorage.getItem(CUSTOMER_TOKEN_KEY),
  set: (token) => localStorage.setItem(CUSTOMER_TOKEN_KEY, token),
  clear: () => localStorage.removeItem(CUSTOMER_TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request(path, { method = 'GET', body, admin = false, customer = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (admin && adminToken.get()) headers.Authorization = `Bearer ${adminToken.get()}`;
  else if (customer && customerToken.get()) headers.Authorization = `Bearer ${customerToken.get()}`;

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
    if (res.status === 401 && customer) {
      customerToken.clear();
      window.dispatchEvent(new Event('sg:customer-logout'));
    }
    const fallback =
      res.status === 502 || res.status === 504
        ? "Can't reach the backend server (port 5000). Make sure both the backend server and MongoDB are running."
        : `Request failed (${res.status})`;
    throw new ApiError(data.message || fallback, res.status, data);
  }
  return data;
}

const q = (params) => new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();

export const api = {
  config: () => request('/config'),
  productByBarcode: (barcode) => request(`/products/barcode/${encodeURIComponent(barcode)}`),
  sampleProducts: () => request('/products/samples'),
  searchProducts: (query = '', category = '') => request(`/products/search?${q({ q: query, category })}`),

  auth: {
    register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
    login: (phone, password) => request('/auth/login', { method: 'POST', body: { phone, password } }),
    me: () => request('/auth/me', { customer: true }),
    requestOtp: (phone) => request('/auth/request-otp', { method: 'POST', body: { phone } }),
    verifyOtp: (phone, otp) => request('/auth/verify-otp', { method: 'POST', body: { phone, otp } }),
    resetPassword: (phone, otp, newPassword) =>
      request('/auth/reset-password', { method: 'POST', body: { phone, otp, newPassword } }),
    getCart: () => request('/auth/cart', { customer: true }),
    saveCart: (items) => request('/auth/cart', { method: 'PUT', body: { items }, customer: true }),
  },

  createOrder: (payload) => request('/orders', { method: 'POST', body: payload, customer: true }),
  coupons: {
    active: () => request('/coupons/active'),
    validate: (code, subtotal) => request('/coupons/validate', { method: 'POST', body: { code, subtotal } }),
  },
  submitFeedback: (payload) => request('/feedback', { method: 'POST', body: payload }),
  trackVisit: (visitorId, path, screenWidth) =>
    request('/analytics/visit', { method: 'POST', body: { visitorId, path, screenWidth } }),
  myOrders: () => request('/orders/mine', { customer: true }),
  getOrder: (id) => request(`/orders/${id}`),
  createPayment: (id) => request(`/orders/${id}/create-payment`, { method: 'POST', body: {} }),
  payOrder: (id, payload = {}) => request(`/orders/${id}/pay`, { method: 'POST', body: payload }),
  cancelOrder: (id) => request(`/orders/${id}/cancel`, { method: 'POST', body: {} }),
  refundOrder: (id) => request(`/orders/${id}/refund`, { method: 'POST', body: {} }),

  admin: {
    login: (username, password) => request('/admin/login', { method: 'POST', body: { username, password } }),
    stats: () => request('/admin/stats', { admin: true }),
    customers: () => request('/admin/customers', { admin: true }),

    products: (search = '') => request(`/products?${q({ q: search })}`, { admin: true }),
    createProduct: (data) => request('/products', { method: 'POST', body: data, admin: true }),
    updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: data, admin: true }),
    deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE', admin: true }),
    bulkProducts: (products) => request('/products/bulk', { method: 'POST', body: { products }, admin: true }),

    settings: () => request('/admin/settings', { admin: true }),
    updateSettings: (data) => request('/admin/settings', { method: 'PUT', body: data, admin: true }),
    staff: () => request('/admin/staff', { admin: true }),
    createStaff: (data) => request('/admin/staff', { method: 'POST', body: data, admin: true }),
    deleteStaff: (id) => request(`/admin/staff/${id}`, { method: 'DELETE', admin: true }),

    coupons: () => request('/coupons', { admin: true }),
    createCoupon: (data) => request('/coupons', { method: 'POST', body: data, admin: true }),
    toggleCoupon: (id) => request(`/coupons/${id}/toggle`, { method: 'PATCH', admin: true }),
    deleteCoupon: (id) => request(`/coupons/${id}`, { method: 'DELETE', admin: true }),

    feedback: () => request('/feedback', { admin: true }),
    toggleFeedbackRead: (id) => request(`/feedback/${id}/read`, { method: 'PATCH', admin: true }),
    deleteFeedback: (id) => request(`/feedback/${id}`, { method: 'DELETE', admin: true }),

    traffic: () => request('/analytics/summary', { admin: true }),

    orders: ({ status, search } = {}) => request(`/admin/orders?${q({ status, q: search })}`, { admin: true }),
    orderByCode: (code) => request(`/admin/orders/code/${encodeURIComponent(code)}`, { admin: true }),
    allowExit: (id) => request(`/admin/orders/${id}/exit`, { method: 'POST', admin: true }),
    autoVerifyGate: (code, measuredWeightGrams) =>
      request('/admin/gate/auto-verify', { method: 'POST', body: { code, measuredWeightGrams }, admin: true }),

    security: () => request('/admin/security', { admin: true }),
    triggerEasAlert: (label) => request('/admin/security/eas-trigger', { method: 'POST', body: { label }, admin: true }),
    resolveAlert: (id) => request(`/admin/security/${id}/resolve`, { method: 'PATCH', admin: true }),
  },
};
