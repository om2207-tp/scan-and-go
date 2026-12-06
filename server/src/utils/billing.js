import crypto from 'node:crypto';

// All money maths is done in paise (integers) to avoid floating point errors.
const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);
const toRupees = (paise) => Math.round(paise) / 100;

/**
 * Builds bill lines and totals from products + quantities.
 * Prices are GST-inclusive, so GST is extracted from the price:
 *   gst = lineTotal * rate / (100 + rate)
 */
export function buildBill(lines) {
  let mrpTotal = 0;
  let grandTotal = 0;
  let gstAmount = 0;
  let itemCount = 0;
  let expectedWeightGrams = 0;

  const items = lines.map(({ product, qty }) => {
    const price = toPaise(product.price);
    const mrp = toPaise(product.mrp && product.mrp > product.price ? product.mrp : product.price);
    const lineTotal = price * qty;
    const rate = Number(product.gstRate) || 0;
    const unitWeight = Number(product.weightGrams) || 250;

    mrpTotal += mrp * qty;
    grandTotal += lineTotal;
    gstAmount += Math.round((lineTotal * rate) / (100 + rate));
    itemCount += qty;
    expectedWeightGrams += unitWeight * qty;

    return {
      product: product._id,
      barcode: product.barcode,
      name: product.name,
      brand: product.brand,
      unit: product.unit,
      price: toRupees(price),
      mrp: toRupees(mrp),
      gstRate: rate,
      qty,
      lineTotal: toRupees(lineTotal),
    };
  });

  return {
    items,
    itemCount,
    expectedWeightGrams,
    totals: {
      mrpTotal: toRupees(mrpTotal),
      savings: toRupees(mrpTotal - grandTotal),
      gstAmount: toRupees(gstAmount),
      grandTotal: toRupees(grandTotal),
    },
  };
}

// No 0/O/1/I/L so the code is easy to read out at the exit gate
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateOrderNo() {
  let code = 'SG';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return code;
}

// Fake transaction ID for simulated payments, e.g. "TXN2610061047A9F3K2"
export function generateTransactionId() {
  const now = new Date();
  const stamp = [now.getFullYear() % 100, now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes()]
    .map((n) => String(n).padStart(2, '0'))
    .join('');
  let tail = '';
  for (let i = 0; i < 6; i++) tail += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return `TXN${stamp}${tail}`;
}
