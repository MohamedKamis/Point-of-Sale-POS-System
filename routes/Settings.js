// routes/settings.js - متناسق مع كودك ✅
import express from 'express';
import Settings from '../models/Settings.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

// POST /api/settings/drawer
router.post('/drawer', protect, adminOnly, async (req, res) => {
  try {
    const settings = await Settings.set('drawer', req.body);
    res.json({ 
      success: true, 
      message: 'تم حفظ إعدادات الدرج',
      drawer: settings 
    });
  } catch (err) {
    console.error('Drawer settings error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/settings/delivery
router.post('/delivery', protect, adminOnly, async (req, res) => {
  try {
    const settings = await Settings.set('delivery', req.body);
    res.json({ 
      success: true, 
      message: 'تم حفظ إعدادات الدليفري',
      delivery: settings 
    });
  } catch (err) {
    console.error('Delivery settings error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/settings/drawer
router.get('/drawer', protect, async (req, res) => {
  try {
    const settings = await Settings.get('drawer') || {};
    res.json({ success: true, drawer: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/settings/delivery
router.get('/delivery', protect, async (req, res) => {
  try {
    const settings = await Settings.get('delivery') || {};
    res.json({ success: true, delivery: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;