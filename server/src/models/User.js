import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    phone: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    cart: {
      type: [
        {
          barcode: { type: String, required: true },
          qty: { type: Number, required: true, min: 1, max: 99 },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function toPublic() {
  return { id: this._id, name: this.name, phone: this.phone };
};

export const User = mongoose.model('User', userSchema);
