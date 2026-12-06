import mongoose from 'mongoose';

export const ORDER_STATUS = {
  PENDING_PAYMENT: 'PENDING_PAYMENT', // order created, waiting for payment
  PAID: 'PAID', //                      paid, exit pass is valid
  COMPLETED: 'COMPLETED', //            exit pass checked at the gate
  CANCELLED: 'CANCELLED',
};

// Each item is a snapshot of the product at the time of purchase,
// so later price changes don't alter old bills.
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    barcode: String,
    name: String,
    brand: String,
    unit: String,
    price: Number,
    mrp: Number,
    gstRate: Number,
    qty: Number,
    lineTotal: Number,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    // Short human-friendly code, e.g. "SG7K2PQX". Shown on the exit pass.
    orderNo: { type: String, required: true, unique: true },

    items: { type: [orderItemSchema], default: [] },
    itemCount: { type: Number, default: 0 },
    expectedWeightGrams: { type: Number, default: 0 },

    totals: {
      mrpTotal: { type: Number, default: 0 },
      savings: { type: Number, default: 0 },
      couponDiscount: { type: Number, default: 0 },
      gstAmount: { type: Number, default: 0 }, // included in grandTotal
      grandTotal: { type: Number, default: 0 },
    },

    coupon: {
      code: { type: String },
      discountAmount: { type: Number, default: 0 },
    },

    customer: {
      name: { type: String, trim: true, maxlength: 60 },
      phone: { type: String, trim: true },
    },

    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING_PAYMENT,
    },

    payment: {
      method: { type: String, default: 'UPI' },
      transactionId: { type: String },
      paidAt: Date,
    },

    exitVerifiedAt: Date,
    cancelledAt: Date,
  },
  { timestamps: true }
);

orderSchema.index({ status: 1, createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
