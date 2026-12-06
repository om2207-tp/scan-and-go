import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    barcode: {
      type: String,
      required: [true, 'Barcode is required'],
      unique: true,
      trim: true,
      match: [/^\d{6,14}$/, 'Barcode must be 6 to 14 digits'],
    },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 120 },
    brand: { type: String, trim: true, default: '', maxlength: 60 },
    category: { type: String, trim: true, default: 'General', maxlength: 60 },
    unit: { type: String, trim: true, default: '', maxlength: 30 }, // e.g. "500 g", "1 L"
    description: { type: String, trim: true, default: '', maxlength: 500 },

    // Selling price in rupees, GST included (like the price printed on the shelf)
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    mrp: { type: Number, min: [0, 'MRP cannot be negative'] },
    gstRate: { type: Number, default: 0, min: 0, max: 40 }, // percent

    stock: { type: Number, default: 0, min: [0, 'Stock cannot be negative'] },
    weightGrams: { type: Number, default: 250, min: [1, 'Weight must be positive'] },
    isActive: { type: Boolean, default: true },
    imageUrl: { type: String, trim: true, default: '' },
    source: { type: String, trim: true, default: 'store' },
    priceSource: { type: String, trim: true, default: 'store' },
    details: {
      madeBy: { type: String, trim: true, default: '' },
      ingredients: { type: String, trim: true, default: '' },
      nutrition: { type: String, trim: true, default: '' },
      allergens: { type: String, trim: true, default: '' },
      origin: { type: String, trim: true, default: '' },
      packaging: { type: String, trim: true, default: '' },
      labels: { type: String, trim: true, default: '' },
    },
  },
  { timestamps: true }
);

productSchema.index({ name: 1 });
productSchema.index({ category: 1 });

export const Product = mongoose.model('Product', productSchema);
