// routes/drawers.js - Device-Based Shift + Multi-Staff ✅
// One Drawer Per Shift + Auto orderNumber + JSONB
import express from 'express';
import Device from '../models/Device.js';
import Drawer from '../models/Drawer.js';
import Shift from '../models/Shift.js';
import { protect, adminOnly, deviceAuth } from '../middleware/auth.js';
import jwt from 'jsonwebtoken';
import { jwtSecret } from '../db.js';

const router = express.Router();
const signToken = (deviceKey) => jwt.sign({ deviceKey }, jwtSecret);

 // GET /api/drawers/current — الدرج الحالي للجهاز

router.post('/current', deviceAuth, async (req, res) => {
  try {
    const deviceKey = req.device; // ✅ من الـ deviceAuth
    // console.log(deviceKey);
    
    // ✅ جيب الوردية أولاً
    const currentShift = await Device.getCurrentShift(deviceKey);
    if (!currentShift) {
      return res.json({ 
        success: true, 
        drawer: null, 
        message: 'مفيش وردية مفتوحة لهذا الجهاز' 
      });
    }
  //  console.log(currentShift);
  //  console.log(currentShift.id);
   
    // ✅ جيب الدرج بتاع الوردية
    const drawer = await Drawer.findCurrent(currentShift.id);
    // console.log(drawer);
    
    res.json({ 
      success: true, 
      drawer,
      currentShift,
      deviceKey
    });
  } catch (err) {
    console.error('Drawer current error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/drawers/transaction — تسجيل معاملة (Multi-Staff)
 router.post('/transaction', deviceAuth, async (req, res) => {
  try {
    const { 
      shiftId, 
      orderId, 
      amount, 
      drawerId,
      paymentMethod, 
      type = 'in', 
      note,
      staffId 
    } = req.body;

    // console.log('Transaction request:', req.body);

    if (!shiftId) {
      return res.status(400).json({ success: false, message: 'shiftId مطلوب' });
    }

    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'المبلغ مطلوب ويجب أن يكون أكبر من صفر' });
    }

    const shift = await Shift.findById(shiftId);
    if (!shift || !shift.isOpen) {
      return res.status(400).json({ success: false, message: 'الوردية غير مفتوحة أو غير موجودة' });
    }

    // ✅ Fix 1: استخدم findCurrent بدل findDrawers
    // const drawer = await Drawer.findCurrent(shiftId);
    const drawer = await Drawer.findByIdWithTransactions(drawerId, false);
    if (!drawer) {
      return res.status(400).json({ success: false, message: 'الدرج غير موجود لهذه الوردية' });
    }
    const balance = await Drawer.getBalance(drawer.id);
    // ✅ Fix 2: Drawer.addTransaction مش addDrawerTransaction
    const transaction = await Drawer.addTransaction(drawer.id, {
      shiftId: parseInt(shiftId),
      orderId: orderId ? parseInt(orderId) : null,
      amount: parseFloat(amount),
      paymentMethod: paymentMethod || 'cash',
      staffId: staffId ? parseInt(staffId) : null,
      staffName: req.user?.name || req.device?.name || 'System',
      type: type === 'out' ? 'out' : 'in',
      note: note || ''
    });

    res.json({ 
      success: true, 
      message: 'تم تسجيل المعاملة بنجاح',
      transaction,
      drawerId: drawer.id,
      balance 
    });

  } catch (err) {
    console.error('Drawer transaction error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});
// POST /api/drawers/close — قفل الدرج (مع الوردية)
router.post('/close', deviceAuth, async (req, res) => {
  try {
    const { drawerId } = req.body;
    
    const drawer = await Drawer.findByIdWithTransactions(drawerId);
    if (!drawer || !drawer.isOpen) {
      return res.status(400).json({ 
        success: false, 
        message: 'الدرج غير مفتوح' 
      });
    }

    const closedDrawer = await Drawer.close(drawerId);
    
    // ✅ Staff Breakdown في الـ Response
    res.json({ 
      success: true, 
      message: 'تم قفل الدرج بنجاح',
      drawer: closedDrawer,
      staffBreakdown: drawer.staffBreakdown,
      finalSummary: drawer.summary
    });
  } catch (err) {
    console.error('Drawer close error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/drawers — كل الدرج المفتوح (أدمن)
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const drawers = await Drawer.findAllOpen();
    res.json({ 
      success: true, 
      count: drawers.length, 
      drawers 
    });
  } catch (err) {
    console.error('Drawers list error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/drawers/:id/transactions — معاملات درج مع فلاتر
router.get('/:id/transactions', deviceAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { staffId, dateFrom, dateTo, paymentMethod } = req.query;
    // console.log('---------------------->>>');
    
    // console.log(id,staffId,dateFrom);
    
    const filters = {};
    if (staffId) filters.staffId = staffId;
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;
    if (paymentMethod) filters.paymentMethod = paymentMethod;

    const transactions = await Drawer.getTransactions(id, filters);
    
    res.json({ 
      success: true, 
      count: transactions.length, 
      transactions 
    });
  } catch (err) {
    console.error('Drawer transactions error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/drawers/:id/summary — ملخص الدرج
router.get('/:id/summary', deviceAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const summary = await Drawer.getSummary(id);
    
    res.json({ 
      success: true, 
      summary 
    });
  } catch (err) {
    console.error('Drawer summary error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;