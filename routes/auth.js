// routes/auth.js - PostgreSQL + User Class ✅
import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';  // ← User class بتاعك
import { protect, adminOnly } from '../middleware/auth.js';
import { jwtSecret, jwtExpire } from '../db.js';  // ← db.js بتاعك
import path from 'path';

const router = express.Router();
const signToken = (id,userData) => jwt.sign({ id,userData }, jwtSecret, { expiresIn: jwtExpire });

// ─── LOGIN ───────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body;
    if (!code || !/^\d{8}$/.test(code))
      return res.status(400).json({ success: false, message: 'الكود يجب أن يكون 8 أرقام بالضبط' });

    // ✅ User.findActive() بتاعك
    const users = await User.findActive();
    if (!users.length)
      return res.status(404).json({ success: false, message: 'لا يوجد مستخدمين نشطين' });

    let matched = null;
    for (const user of users) {
      if (await User.matchCode(user.code, code)) {  // ✅ User.matchCode()
        matched = user;
        break;
      }
    }

    if (!matched)
      return res.status(401).json({ success: false, message: 'الكود غير صحيح' });

    // ✅ cleanUser() بيجيب الـ permissions جاهزة
    const userData = await User.findById(matched.id);
    // console.log(userData.permissions);
    
    res.json({
      success: true,
      token: signToken(matched.id,userData.permissions),
      user: userData  // ✅ permissions جاهزة من cleanUser()
    });
  } catch (err) {
    console.error('💥 Login error:', err);
    res.status(500).json({ success: false, message: 'خطأ في السيرفر' });
  }
});

// ─── REGISTER (admin only) ───────────────────────────────
router.post('/register', protect, adminOnly, async (req, res) => {
  try {
    const { name, code, role, phone, permissions } = req.body;

    if (!code || !/^\d{8}$/.test(code))
      return res.status(400).json({ success: false, message: 'الكود يجب أن يكون 8 أرقام بالضبط' });

    const user = await User.create({ 
      name, 
      code, 
      role: role || 'cashier', 
      phone, 
      permissions: permissions || {} 
    });

    res.status(201).json({
      success: true,
      message: 'تم إنشاء المستخدم بنجاح',
      user  // ✅ permissions جاهزة من cleanUser()
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── UPDATE USER (admin only) ────────────────────────────
router.put('/users/:id', protect, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const updatedUser = await User.update(parseInt(id), updates);

    if (!updatedUser)
      return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });

    res.json({
      success: true,
      user: updatedUser  // ✅ permissions جاهزة
    });
  } catch (err) {
    console.error('Update error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET ME ──────────────────────────────────────────────
router.get('/me', protect, (req, res) => {
  res.json({ success: true, user: req.user });
});

// ─── GET USERS (admin only) ──────────────────────────────
router.get('/users', protect, adminOnly, async (req, res) => {
  const users = await User.findAll();  // ✅ permissions جاهزة
  res.json({ success: true, users });
});

// ─── SEED ADMIN ──────────────────────────────────────────
router.post('/seed-admin', async (req, res) => {
  try {
    await User.seedAdmin();
    res.json({ 
      success: true, 
      message: 'تم إنشاء الأدمن بنجاح', 
      code: '01234567' 
    });
  } catch (err) {
    if (err.message.includes('موجود')) {
      return res.status(400).json({ 
        success: false, 
        message: 'الأدمن موجود مسبقاً' 
      });
    }
    console.error('Seed admin error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

router.get('/download', (req, res) => {
   if (req.originalUrl.startsWith('/api')) {
  const filePath = path.join(__dirname, 'app-debug.apk');
  return res.download(filePath);
}
});

export default router;