import mongoose from 'mongoose';

const visitSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, trim: true, maxlength: 64 },
    path: { type: String, trim: true, default: '/', maxlength: 160 },
    platform: { type: String, enum: ['Mobile', 'Tablet', 'Desktop'], default: 'Desktop' },
    os: { type: String, trim: true, default: 'Other' },
    browser: { type: String, trim: true, default: 'Other' },
    userAgent: { type: String, trim: true, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

visitSchema.index({ createdAt: -1 });
visitSchema.index({ visitorId: 1 });

export const Visit = mongoose.model('Visit', visitSchema);
