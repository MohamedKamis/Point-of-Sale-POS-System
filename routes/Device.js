// routes/devices.js - Device-Based Shift System ✅
// Multi-Staff + Auto orderNumber + JSONB Summaries
import express from 'express';
import Device from '../models/Device.js';
import Drawer from '../models/Drawer.js';
import Shift from '../models/Shift.js';
import Order from '../models/Order.js'; // افترض وجوده
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { jwtSecret } from '../db.js';

import { protect, adminOnly, deviceAuth } from '../middleware/auth.js';

const router = express.Router();
const signToken = (deviceKey) => jwt.sign({ deviceKey }, jwtSecret);

// POST /api/devices/register (أدمن فقط)
router.post('/register', protect, adminOnly, async (req, res) => {
  try {
    const { name, location } = req.body;
    
    if (!name) 
      return res.status(400).json({ success: false, message: 'الاسم مطلوب' });

    const device = await Device.create({ name, location });
    
    res.status(201).json({ 
      success: true, 
      message: 'تم تسجيل الجهاز بنجاح',
      device,
      deviceKey: device.deviceKey // ✅ camelCase
    });
  } catch (err) {
    console.error('Device register error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/devices/identify — الجهاز يعرّف نفسه
router.post('/identify', protect, async (req, res) => {
  try {
    const { deviceKey } = req.body;
    if (!deviceKey)
      return res.status(400).json({ success: false, message: 'deviceKey مطلوب' });

    const device = await Device.findByKey(deviceKey);
    if (!device)
      return res.status(404).json({ success: false, message: 'الجهاز غير مسجل — تواصل مع المدير' });

    // ✅ حدّث lastSeenAt و lastUsedBy (الموظف الحالي)
    const updatedDevice = await Device.update(device.id, {
      lastSeenAt: new Date().toISOString(),
      lastUsedBy: req.user?.id || null
    });

    // ✅ جيب الوردية الحالية للجهاز ده
    const currentShift = await Device.getCurrentShift(deviceKey);
    
    // ✅ جيب الدرج
    let drawer = null;
    if (currentShift?.shiftId) {
      drawer = await Drawer.findCurrent(currentShift.shiftId);
    }

    const deviceToken = signToken(deviceKey);

    res.json({
      success: true,
      deviceToken,
      device: updatedDevice,
      currentShift: currentShift || null,  // ✅ Device-Based
      drawer: drawer || null,
      hasOpenShift: !!currentShift        // ✅ حالة الوردية
    });
  } catch (err) {
    console.error('Device identify error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/devices/shift/open — فتح وردية جديدة
router.post('/shift/open', deviceAuth, async (req, res) => {
  try {
    const { deviceKey, staffId, openCash = 0 } = req.body;
    
    if (!deviceKey || !staffId) {
      return res.status(400).json({ 
        success: false, 
        message: 'deviceKey و staffId مطلوبان' 
      });
    }

    const shift = await Shift.create({ 
      deviceKey, 
      openedBy: staffId, 
      openCash 
    });

    res.status(201).json({
      success: true,
      message: 'تم فتح الوردية بنجاح',
      shift
    });
  } catch (err) {
    console.error('Shift open error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/devices/shift/close — قفل الوردية
router.post('/shift/close', deviceAuth, async (req, res) => {
  try {
    const { shiftId, staffId } = req.body;
    
    if (!shiftId || !staffId) {
      return res.status(400).json({ 
        success: false, 
        message: 'shiftId و staffId مطلوبان' 
      });
    }

    // ✅ جيب الوردية مع الـ summary التلقائي (staffBreakdown)
    const shift = await Shift.findById(shiftId);
    if (!shift || !shift.isOpen) {
      return res.status(400).json({ 
        success: false, 
        message: 'الوردية غير مفتوحة' 
      });
    }

    const closedShift = await Shift.close(shiftId, staffId);

    res.json({
      success: true,
      message: 'تم قفل الوردية بنجاح',
      shift: closedShift,
      finalSummary: shift.summary,        // ✅ JSONB مع staffBreakdown
      staffBreakdown: shift.staff_report  // ✅ تقرير الموظفين
    });
  } catch (err) {
    console.error('Shift close error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/devices/order/create — إنشاء أوردر (Multi-Staff)
router.post('/order/create', deviceAuth, async (req, res) => {
  try {
    const { deviceKey, shiftId, staffId, /* order data بدون orderNumber */ items, total, paymentMethod } = req.body;
    
    if (!deviceKey || !shiftId || !staffId) {
      return res.status(400).json({ 
        success: false, 
        message: 'deviceKey, shiftId, staffId مطلوبة' 
      });
    }

    // ✅ فحص الوردية مفتوحة
    const shift = await Shift.findById(shiftId);
    if (!shift || !shift.isOpen) {
      return res.status(400).json({ success: false, message: 'الوردية غير مفتوحة' });
    }

    // ✅ إنشاء الأوردر (orderNumber = NULL - auto-generated)
    const order = await Order.create({
      shiftId,
      staffId,           // ✅ الموظف الحالي (Break Coverage)
      deviceKey,
      items,
      total: parseFloat(total),
      paymentMethod,
      // ✅ orderNumber مش موجود - الداتابيز هتحطه
    });

    // ✅ إضافة Transaction (تلقائي الـ summary)
    const drawer = await Drawer.findCurrent(shiftId);
    await Drawer.addTransaction(drawer.id, {
      orderId: order.id,
      // orderNumber: null, // ✅ Auto-generated
      amount: parseFloat(total),
      paymentMethod,
      staffId,
      staffName: req.user?.name || 'Unknown',
      type: 'in'
    });

    res.status(201).json({
      success: true,
      message: 'تم إنشاء الأوردر بنجاح',
      order,
      // الـ summary بيتحدث تلقائياً via Trigger
    });
  } catch (err) {
    console.error('Order create error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/devices/login — تسجيل دخول الموظف
router.post('/login', deviceAuth, async (req, res) => {
  try {
    const { deviceKey, staffId } = req.body; // ✅ staffId للـ Multi-Staff
    
    if (!deviceKey || !staffId) {
      return res.status(400).json({ success: false, message: 'deviceKey و staffId مطلوبان' });
    }

    const device = await Device.findByKey(deviceKey);
    if (!device) {
      return res.status(404).json({ success: false, message: 'الجهاز غير مسجل' });
    }

    // ✅ حدّث lastUsedBy بالموظف الحالي
    await Device.update(device.id, { lastUsedBy: staffId });

    // ✅ جيب الوردية الحالية
    const currentShift = await Device.getCurrentShift(deviceKey);

    res.json({
      success: true,
      device,
      currentShift: currentShift || null,
      staffId,  // ✅ تأكيد تسجيل الدخول
      message: 'تم تسجيل الدخول بنجاح'
    });
  } catch (err) {
    console.error('Device login error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/devices — كل الأجهزة (أدمن)
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const devices = await Device.findAll();
    res.json({ success: true, count: devices.length, devices });
  } catch (err) {
    console.error('Devices list error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/devices/:id — تفعيل/تعطيل
router.patch('/:id', protect, adminOnly, async (req, res) => {
  try {
    const deviceId = req.params.id;
    const { isActive } = req.body;
    
    const device = await Device.findById(deviceId);
    if (!device) {
      return res.status(404).json({ success: false, message: 'الجهاز غير موجود' });
    }
    
    const updatedDevice = await Device.update(deviceId, { isActive });
    
    res.json({ 
      success: true, 
      message: `تم ${isActive ? 'تفعيل' : 'تعطيل'} "${device.name}"`,
      device: updatedDevice 
    });
  } catch (err) {
    console.error('Device toggle error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/devices/:id — حذف نهائي
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const device = await Device.findById(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, message: 'الجهاز غير موجود' });
    }

    await Device.delete(req.params.id);
    res.json({ success: true, message: `تم حذف "${device.name}" نهائياً` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;