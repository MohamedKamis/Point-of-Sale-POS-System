import { Router } from 'express';
const router = Router();

import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { protect, adminOnly } from '../middleware/auth.js';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body;
    if (!code || !/^\d{8}$/.test(code))
      return res.status(400).json({ success: false, message: 'الكود 8 أرقام' });

    const users = await User.find({ isActive: true });
    let matched = null;
    for (const u of users) {
      if (await u.matchCode(code)) { matched = u; break; }
    }

    if (!matched)
      return res.status(401).json({ success: false, message: 'كود غلط' });

    const token = signToken(matched._id);
    res.json({
      success: true,
      token,
      user: { id: matched._id, name: matched.name, role: matched.role }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ سيرفر' });
  }
});

// POST /api/auth/register (admin only)
router.post('/register', protect, adminOnly, async (req, res) => {
  try {
    const { name, code, role, phone } = req.body;
    if (!name || !code || !/^\d{8}$/.test(code))
      return res.status(400).json({ success: false, message: 'بيانات ناقصة' });

    const user = await User.create({ name, code, role, phone });
    res.status(201).json({ 
      success: true, 
      user: { id: user._id, name: user.name, role: user.role } 
    });
  } catch (err) {
    if (err.code === 11000)
      return res.status(400).json({ success: false, message: 'الكود مستخدم' });
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  const user = await User.findById(req.user.id).select('-code');
  res.json({ success: true, user });
});

// GET /api/auth/users (admin only)
router.get('/users', protect, adminOnly, async (req, res) => {
  const users = await User.find({ isActive: true }).select('-code').sort({ createdAt: -1 });
  res.json({ success: true, users });
});

// PUT /api/auth/users/:id (admin only)
router.put('/users/:id', protect, adminOnly, async (req, res) => {
  const { code, ...rest } = req.body;
  if (code && !/^\d{8}$/.test(code))
    return res.status(400).json({ success: false, message: 'كود غلط' });
    
  const user = await User.findByIdAndUpdate(
    req.params.id, 
    { ...rest, ...(code && { code }) }, 
    { new: true, runValidators: true }
  ).select('-code');
  
  res.json({ success: true, user });
});

// POST /api/auth/seed-admin
router.post('/seed-admin', async (req, res) => {
  try {
    const exists = await User.findOne({ role: 'admin', isActive: true });
    if (exists) 
      return res.status(400).json({ success: false, message: 'الأدمن موجود' });
      
    const admin = await User.create({ name: 'الأدمن', code: '12345678', role: 'admin' });
    res.json({ 
      success: true, 
      message: '✅ الأدمن جاهز', 
      code: '12345678'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
// models/User.js