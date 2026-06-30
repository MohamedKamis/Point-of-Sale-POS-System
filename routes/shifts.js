// routes/shifts.js - Device-Based Shift System ✅
// Multi-Staff + JSONB Auto-Summary + Per-Device
import express from 'express';
import Shift from '../models/Shift.js';
import Device from '../models/Device.js';
import { protect, adminOnly, deviceAuth } from '../middleware/auth.js';

const shiftRouter = express.Router();

// GET /api/shifts/current — الوردية الحالية للجهاز
shiftRouter.post('/current', deviceAuth, async (req, res) => {
  try {
    const deviceKey = req.device;
    // ✅ وردية الجهاز الحالي
    const currentShift = await Device.getCurrentShift(deviceKey);
    
    res.json({ 
      success: true, 
      shift: currentShift || null 
    });
  } catch (err) {
    console.error('Shift current error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/shifts — كل الورديات (أدمن)
shiftRouter.get('/', protect, adminOnly, async (req, res) => {
  try {
    const { deviceKey } = req.query;
    let shifts;
    
    if (deviceKey) {
      // ✅ ورديات جهاز معين
      shifts = await Shift.findByDevice(deviceKey);
    } else {
      // ✅ كل الورديات
      shifts = await Shift.findAll();
    }
    
    res.json({ 
      success: true, 
      count: shifts.length, 
      shifts 
    });
  } catch (err) {
    console.error('Shifts list error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});
// ✅ إضافة GET /api/shifts/:id — جلب وردية واحدة
shiftRouter.get('/:id', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const shift = await Shift.findById(id);
    if (!shift) {
      return res.status(404).json({ 
        success: false, 
        message: 'الوردية غير موجودة' 
      });
    }

    res.json({ 
      success: true, 
      shift 
    });
  } catch (err) {
    console.error('Shift get error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});
// GET /api/shifts/:id/staff — تقرير الموظفين
shiftRouter.get('/:id/staff', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const staffBreakdown = await Shift.getStaffBreakdown(id);
    
    res.json({ 
      success: true, 
      count: staffBreakdown.length,
      staffBreakdown 
    });
  } catch (err) {
    console.error('Shift staff error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/shifts — فتح وردية جديدة (Device-Based)
shiftRouter.post('/', deviceAuth, protect, async (req, res) => {
  try {
    const { openCash = 0 } = req.body ;
    const deviceKey =req.device;
    const staffId = req.user.id; // ✅ الموظف الحالي
    
    if (!deviceKey) {
      return res.status(400).json({ 
        success: false, 
        message: 'deviceKey مطلوب' 
      });
    }

    // ✅ فحص عدم وجود وردية مفتوحة للجهاز
    const hasOpenShift = await Device.hasOpenShift(deviceKey);
    if (hasOpenShift) {
      return res.status(400).json({ 
        success: false, 
        message: 'وردية مفتوحة بالفعل لهذا الجهاز' 
      });
    }

    const shift = await Shift.create({ 
      deviceKey, 
      openedBy: staffId, 
      openCash: parseFloat(openCash)
    });

    res.status(201).json({ 
      success: true, 
      message: 'تم فتح الوردية بنجاح',
      shift 
    });
  } catch (err) {
    console.error('Shift create error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/shifts/:id/close — قفل الوردية
shiftRouter.put('/:id/close', deviceAuth, protect, async (req, res) => {
  try {
    const { id } = req.params;
    const staffId = req.user.id; // ✅ اللي قفل
    
    // ✅ جيب الوردية مع الـ summary التلقائي
    const shift = await Shift.findById(id);
    if (!shift || !shift.isOpen) {
      return res.status(400).json({ 
        success: false, 
        message: 'الوردية غير مفتوحة' 
      });
    }

    // ✅ قفل الوردية والدرج (الـ summary جاهز)
    const closedShift = await Shift.close(id, staffId);

    res.json({ 
      success: true, 
      message: 'تم قفل الوردية بنجاح',
      shift: closedShift,
      finalSummary: shift.summary,           // ✅ JSONB مع الأرقام التلقائية
      staffBreakdown: shift.staff_report,    // ✅ تقرير الموظفين
      totalRevenue: shift.summary?.totalRevenue || 0
    });
  } catch (err) {
    console.error('Shift close error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/shifts/:id/summary — **ملغي** (Triggers تلقائي)
// الـ summary بيتحدث تلقائياً via Triggers

// POST /api/shifts/:id/add-order — إضافة أوردر للوردية
shiftRouter.post('/:id/add-order', deviceAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { orderNumber } = req.body;
    
    const shift = await Shift.findById(id);
    if (!shift || !shift.isOpen) {
      return res.status(400).json({ success: false, message: 'الوردية غير مفتوحة' });
    }

    // ✅ الـ Trigger يحدث الـ summary تلقائياً
    // مجرد تأكيد
    res.json({ 
      success: true, 
      message: `تم إضافة الأوردر ${orderNumber} للوردية`,
      shift 
    });
  } catch (err) {
    console.error('Shift add-order error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default shiftRouter;