// Orders placed on this device (no login needed)
const KEY = 'sg_my_orders';

export function listMyOrders() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export function rememberOrder(order) {
  const list = listMyOrders().filter((o) => o.id !== order._id);
  list.unshift({ id: order._id, orderNo: order.orderNo, createdAt: order.createdAt });
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
}
