// routes/customers.js - PostgreSQL ✅
import express from 'express';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';  // ← هتحتاج تحديث Order كمان
import { protect, adminOnly } from '../middleware/auth.js';

const routerCustomers = express.Router();

// GET /api/customers - Search & Filter
routerCustomers.get('/', protect, async (req, res) => {
  try {
    const { search, blocked } = req.query;
    const customers = await Customer.findWithFilter({ search, blocked });
    res.json({ success: true, count: customers.length, customers });
  } catch (err) {
    console.error('Customers GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/customers/:id
routerCustomers.get('/:id', protect, async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer)
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });

    // آخر 10 أوردرات - هتحتاج Order model محدّث
    // const recentOrders = await Order.find({ 'customer.phone': customer.phone })
    //   .sort({ createdAt: -1 }).limit(10);

    res.json({ success: true, customer });
  } catch (err) {
    console.error('Customer GET/:id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/customers
routerCustomers.post('/', protect, adminOnly, async (req, res) => {
  try {
    const customer = await Customer.create(req.body);
    res.status(201).json({ success: true, customer });
  } catch (err) {
    if (err.message.includes('مسجل') || err.message.includes('مطلوبان')) {
      return res.status(400).json({ success: false, message: err.message });
    }
    console.error('Customers POST error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/customers/:id
routerCustomers.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer)
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });
     console.log(req.body);
     
    const updated = await Customer.update(req.params.id, req.body);
    res.json({ success: true, customer: updated });
  } catch (err) {
    console.error('Customers PUT error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/customers/:id/block
routerCustomers.put('/:id/block', protect, adminOnly, async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer)
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });

    const isBlocked = await Customer.toggleBlock(req.params.id);
    res.json({
      success: true,
      message: isBlocked ? 'تم حظر العميل' : 'تم رفع الحظر',
      isBlocked
    });
  } catch (err) {
    console.error('Customers BLOCK error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/customers/:id
routerCustomers.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer)
      return res.status(404).json({ success: false, message: 'العميل غير موجود' });

    await Customer.delete(req.params.id);
    res.json({ success: true, message: 'تم حذف العميل بنجاح' });
  } catch (err) {
    console.error('Customers DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default routerCustomers;