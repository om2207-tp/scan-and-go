import mongoose from 'mongoose';

const storeConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    storeName: { type: String, trim: true, default: '' },
    merchantUpiId: { type: String, trim: true, default: '' },
    showSamples: { type: Boolean, default: false },
    gateWebhookUrl: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const StoreConfig = mongoose.model('StoreConfig', storeConfigSchema);
