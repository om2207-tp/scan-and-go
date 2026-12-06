import mongoose from 'mongoose';

const staffSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 40 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['MANAGER', 'KIOSK'], default: 'MANAGER' },
  },
  { timestamps: true }
);

export const Staff = mongoose.model('Staff', staffSchema);
