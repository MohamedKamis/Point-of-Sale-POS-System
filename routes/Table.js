// routes/tables.js - PostgreSQL ✅
import express from 'express';
import Table from '../models/Table.js';
import Order from '../models/Order.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

// GET /api/tables — كل الطاولات النشطة
router.get('/', protect, async (req, res) => {
  try {
    const tables = await Table.findActive();
    res.json({ success: true, tables });
  } catch (err) {
    console.error('Tables GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/tables — إضافة طاولة (أدمن)
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const table = await Table.create(req.body);
    res.status(201).json({ success: true, table });
  } catch (err) {
    console.error('Tables POST error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/tables/bulk — إضافة دفعة (أدمن)
router.post('/bulk', protect, adminOnly, async (req, res) => {
  try {
    const { count, capacity } = req.body;

    // ✅ validation
    if (!count || isNaN(parseInt(count)) || parseInt(count) < 1)
      return res.status(400).json({ success: false, message: 'عدد الطاولات مطلوب' });

    if (parseInt(count) > 50)
      return res.status(400).json({ success: false, message: 'الحد الأقصى 50 طاولة' });

    const tables = await Table.bulkCreate(parseInt(count), parseInt(capacity) || 4);
    res.status(201).json({ success: true, count: tables.length, tables });
  } catch (err) {
    console.error('Tables bulk error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/tables/:id — تعديل (أدمن)
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const table = await Table.update(req.params.id, req.body);
    if (!table) 
      return res.status(404).json({ success: false, message: 'الطاولة مش موجودة' });
    res.json({ success: true, table });
  } catch (err) {
    console.error('Tables PUT error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/tables/:id — Soft delete (أدمن)
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const table = await Table.update(req.params.id, { isActive: false });
    if (!table) 
      return res.status(404).json({ success: false, message: 'الطاولة مش موجودة' });
    res.json({ success: true, message: 'تم حذف الطاولة' });
  } catch (err) {
    console.error('Tables DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/tables/:id/open
router.post('/:id/open', protect, async (req, res) => {
  try {
    const table = await Table.open(req.params.id);
    if (!table) 
      return res.status(404).json({ success: false, message: 'الطاولة مش موجودة' });
    res.json({ success: true, table });
  } catch (err) {
    console.error('Tables open error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/tables/:id/close
router.post('/:id/close', protect, async (req, res) => {
  try {
    const table = await Table.close(req.params.id);
    if (!table) 
      return res.status(404).json({ success: false, message: 'الطاولة مش موجودة' });
    res.json({ success: true, table });
  } catch (err) {
    console.error('Tables close error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// GET /api/tables/:id/orders
router.get('/:id/orders', protect, async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) 
      return res.status(404).json({ success: false, message: 'الطاولة مش موجودة' });

    // أوردرات الطاولة غير المدفوعة
    const result = await pool.query(
      `SELECT * FROM orders 
       WHERE "tableNumber" = $1 
       AND "isPaid" = false 
       AND status != 'cancelled'
       ORDER BY "createdAt" ASC`,
      [table.number]
    );

    res.json({ 
      success: true, 
      orders: result.rows, 
      table 
    });
  } catch (err) {
    console.error('Tables orders error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;