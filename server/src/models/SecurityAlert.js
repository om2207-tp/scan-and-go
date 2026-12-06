import mongoose from 'mongoose';

const securityAlertSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['UNPAID_EXIT_ATTEMPT', 'WEIGHT_MISMATCH', 'DUPLICATE_PASS', 'INVALID_PASS', 'EAS_TAG_TRIGGERED'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['HIGH', 'CRITICAL', 'MEDIUM'],
      default: 'HIGH',
    },
    orderNo: { type: String, default: '' },
    message: { type: String, required: true, trim: true },
    expectedWeightGrams: { type: Number },
    measuredWeightGrams: { type: Number },
    resolved: { type: Boolean, default: false },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

securityAlertSchema.index({ resolved: 1, createdAt: -1 });

export const SecurityAlert = mongoose.model('SecurityAlert', securityAlertSchema);
