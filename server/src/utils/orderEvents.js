import { EventEmitter } from 'node:events';

// Broadcasts real-time order status changes (e.g., gate unlock) to SSE listeners
export const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(200);

export function emitOrderUpdate(order) {
  if (!order?._id) return;
  orderEvents.emit(`order:${String(order._id)}`, order);
}
