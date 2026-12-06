const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const rupees = (n) => inr.format(Number(n) || 0);

export const dateTime = (d) =>
  d
    ? new Date(d).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

export const timeOnly = (d) =>
  d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';

export const STATUS_LABEL = {
  PENDING_PAYMENT: 'Waiting for payment',
  PAID: 'Paid',
  COMPLETED: 'Exited',
  CANCELLED: 'Cancelled',
};

export const maskPhone = (phone = '') => (phone.length === 10 ? `${phone.slice(0, 2)}••••••${phone.slice(-2)}` : phone);

// Same maths as the server (paise integers). Server totals are final.
export function cartTotals(items) {
  let total = 0;
  let mrpTotal = 0;
  let gst = 0;
  let count = 0;
  for (const { product, qty } of items) {
    const price = Math.round(product.price * 100);
    const mrp = Math.round((product.mrp > product.price ? product.mrp : product.price) * 100);
    const rate = product.gstRate || 0;
    total += price * qty;
    mrpTotal += mrp * qty;
    gst += Math.round((price * qty * rate) / (100 + rate));
    count += qty;
  }
  return {
    count,
    total: total / 100,
    mrpTotal: mrpTotal / 100,
    savings: (mrpTotal - total) / 100,
    gst: gst / 100,
  };
}
