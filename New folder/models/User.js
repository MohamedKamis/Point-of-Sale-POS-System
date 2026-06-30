import { Schema, model } from 'mongoose';
import bcrypt from 'bcryptjs';  // ✅ bcryptjs مش bcrypt

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  code: {
    type: String,
    required: true,
    unique: true,
  },
  role: { type: String, enum: ['admin', 'staff'], default: 'staff' },
  phone: { type: String, trim: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

// Hash code قبل الحفظ
userSchema.pre('save', async function (next) {
  if (!this.isModified('code')) return next();
  this.code = await bcrypt.hash(this.code, 12);
  next();
});

// مقارنة الكود
userSchema.methods.matchCode = async function (enteredCode) {
  return await bcrypt.compare(enteredCode, this.code);
};

export default model('User', userSchema);