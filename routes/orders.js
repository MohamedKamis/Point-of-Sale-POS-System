// routes/orders.js - PostgreSQL كامل مع الـ routes الجديدة ✅
import express from 'express';
import Order from '../models/Order.js';
import Drawer from '../models/Drawer.js';
import Customer from '../models/Customer.js';
import { protect, adminOnly } from '../middleware/auth.js';

const routerOrders = express.Router();

// GET /api/orders
routerOrders.get('/', protect, async (req, res) => {
  try {
    const { status, type, date } = req.query;
    console.log('---------------------------->>>>');
    console.log(status, type, date );
    
    const orders = await Order.findWithFilter({ status, type, date });
    console.log(orders);
    
    res.json({ success: true, count: orders.length, orders });
  } catch (err) {
    console.error('Orders GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});
routerOrders.put('/bulk-status', protect, async (req, res) => {
  try {
    const { ids, status } = req.body;
    if (!ids?.length) 
      return res.status(400).json({ success: false, message: 'ابعت ids array' });

    let updatedCount = 0; // ✅ let مش const
    const errors = [];

    for (const id of ids) {
      try {
        const order = await Order.findById(id);
        if (!order) {
          errors.push(`Order ${id}: غير موجود`);
          continue;
        }

        const updates = { status };
        const timings = order.timings || {};
        if (status === 'preparing') timings.prepstartat = new Date().toISOString();
        if (status === 'ready')     timings.readyat     = new Date().toISOString();
        if (status === 'delivered') timings.deliveredat = new Date().toISOString();
        updates.timings = timings;

        await Order.update(id, updates);
        updatedCount++; // ✅ هيشتغل دلوقتي
      } catch (e) {
        errors.push(`Order ${id}: ${e.message}`);
      }
    }

    res.json({ 
      success: true, 
      message: `تم تحديث ${updatedCount} أوردر${errors.length ? ` (${errors.length} خطأ)` : ''}`,
      updated: updatedCount,
      errors: errors.slice(0, 5)
    });
  } catch (err) {
    console.error('Order bulk-status error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});
// GET /api/orders/:id
routerOrders.get('/:id', protect, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) 
      return res.status(404).json({ success: false, message: 'الأوردر غير موجود' });
    res.json({ success: true, order });
  } catch (err) {
    console.error('Order GET/:id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/orders
routerOrders.post('/', protect, async (req, res) => {
  try {
    const order = await Order.create(req.body);

    // Update/Create customer
    let customer = await Customer.findByPhone(order.customer.phone);
    
    if (customer) {
  customer.totalOrders += 1;
  customer.totalSpent = parseFloat(customer.totalSpent || 0) + parseFloat(order.totalamount || 0); // ✅
  await Customer.update(customer.id, {
    totalOrders: customer.totalOrders,
    totalSpent: customer.totalSpent
  });
}else {
      await Customer.create({
        name: order.customer.name,
        phone: order.customer.phone,
        addresses: order.customer.address ? [order.customer.address] : [],
        totalorders: 1,
        totalspent: parseFloat(order.totalamount)
      });
    }

    res.status(201).json({ success: true, order });
  } catch (err) {
    console.error('❌ Order creation error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});
// PUT /api/orders/:id/add-items
routerOrders.put('/:id/add-items', protect, async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || !items.length)
      return res.status(400).json({ success: false, message: 'ابعت items array' });

    const order = await Order.addItems(
      req.params.id,
      items,
      req.user?.id   || null,   // ← staffId من الـ token
      req.user?.name || null    // ← staffName من الـ token
    );

    res.json({ success: true, message: 'تم إضافة الأصناف', order });
  } catch (err) {
    console.error('Order add-items error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});
// PUT /api/orders/:id/status
routerOrders.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.updateStatus(req.params.id, status);
    
    if (!order) 
      return res.status(404).json({ success: false, message: 'الأوردر غير موجود' });
    
    res.json({ success: true, order });
  } catch (err) {
    console.error('Order status error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/orders/:id (admin only)
routerOrders.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const order = await Order.update(req.params.id, req.body);
    if (!order) 
      return res.status(404).json({ success: false, message: 'الأوردر غير موجود' });
    
    res.json({ success: true, order });
  } catch (err) {
    console.error('Order PUT error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/orders/:id (admin only)
routerOrders.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const success = await Order.delete(req.params.id);
    if (!success)
      return res.status(404).json({ success: false, message: 'الأوردر غير موجود' });
    
    res.json({ success: true, message: 'تم حذف الأوردر بنجاح' });
  } catch (err) {
    console.error('Order DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// الـ ROUTES الجديدة 👇
// ═══════════════════════════════════════════════════════════════

// POST /api/orders/:id/discount (admin only)
routerOrders.post('/:id/discount', protect, adminOnly, async (req, res) => {
  try {
    const { type, value } = req.body; // type: 'percent' | 'fixed'
    const order = await Order.findById(req.params.id);
    if (!order) 
      return res.status(404).json({ success: false, message: 'الأوردر مش موجود' });

    let amount = 0;
    const totalAmount = parseFloat(order.totalamount);
    
    if (type === 'percent') {
      amount = (totalAmount * parseFloat(value)) / 100;
    } else if (type === 'fixed') {
      amount = parseFloat(value);
    }

    amount = Math.min(amount, totalAmount); // مش يعدي الإجمالي

    const newTotal = totalAmount - amount;

    const updatedOrder = await Order.update(order.id, {
      discount: { type, value: parseFloat(value), amount },
      totalAmount: newTotal
    });

    res.json({ success: true, order: updatedOrder });
  } catch (err) {
    console.error('Order discount error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/orders/:id/pay

routerOrders.post('/:id/pay', protect, async (req, res) => {

  try {

    const {paymentMethod='cash', shiftId, drawerId } = req.body; // ← جيب shiftId و drawerId
   
    const orderId = req.params.id;
    if (shiftId) {
      const { pool } = await import('../db.js');
      const shiftRes = await pool.query(
        `SELECT id, "isOpen" FROM shifts WHERE id = $1`, [shiftId]
      );
      if (!shiftRes.rows.length || !shiftRes.rows[0].isOpen) {
        return res.status(400).json({ 
          success: false, 
          message: 'الوردية مغلقة — مش ممكن تسجل دفع' 
        });
      }
    }
    const order = await Order.findById(orderId);
    
    if (!order)
      return res.status(404).json({ success: false, message: 'الأوردر مش موجود' });

    if (order.isPaid)
      return res.status(400).json({ success: false, message: 'الأوردر مدفوع مسبقاً' });

    // ✅ تحديث الأوردر
    const updates = {
      isPaid:        true,
      paidAt:        new Date().toISOString(),
      paymentMethod: paymentMethod,
      status:        'delivered',
      shiftId:       shiftId  || null,  // ← ربط بالشيفت
      drawerId:      drawerId || null,  // ← ربط بالدرج
    };

    const updatedOrder = await Order.update(order.id, updates);

    // ✅ تحديث الـ timings
    const timings = order.timings || {};
    timings.deliveredat = new Date().toISOString();
    await Order.update(order.id, { timings });

    // ✅ حدّث الشيفت summary
    if (shiftId) {
      await updateShiftSummary(shiftId, { ...order, paymentMethod: paymentMethod });
    }

    res.json({
      success: true,
      message: 'تم الدفع بنجاح',
      order:   updatedOrder,
    });
  } catch (err) {
    console.error('Order pay error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ✅ دالة تحديث الشيفت summary
async function updateShiftSummary(shiftId, order) {
  try {
    const { pool } = await import('../db.js');

    const shiftResult = await pool.query(
      `SELECT summary FROM shifts WHERE id = $1`, [shiftId]
    );
    if (!shiftResult.rows.length) return;

    const summary = {
  totalOrders:   shiftResult.rows[0].summary?.totalOrders   || 0,
  totalRevenue:  shiftResult.rows[0].summary?.totalRevenue  || 0,
  cashRevenue:   shiftResult.rows[0].summary?.cashRevenue   || 0,
  cardRevenue:   shiftResult.rows[0].summary?.cardRevenue   || 0,
  onlineRevenue: shiftResult.rows[0].summary?.onlineRevenue || 0,
  giftOrders:    shiftResult.rows[0].summary?.giftOrders    || 0,
  discountTotal: shiftResult.rows[0].summary?.discountTotal || 0,
  orderNumbers:  shiftResult.rows[0].summary?.orderNumbers  || []
};

    const amount = parseFloat(order.totalamount ?? order.totalAmount ?? order.amount ?? 0);
    const method = order.paymentmethod;

    summary.totalOrders  += 1;
    summary.totalRevenue += amount;

    if (method === 'cash')   summary.cashRevenue   += amount;
    if (method === 'card')   summary.cardRevenue   += amount;
    if (method === 'online') summary.onlineRevenue += amount;

    if (order.ordernumber) summary.orderNumbers.push(order.ordernumber);

    // تقريب
    summary.totalRevenue  = +summary.totalRevenue.toFixed(2);
    summary.cashRevenue   = +summary.cashRevenue.toFixed(2);
    summary.cardRevenue   = +summary.cardRevenue.toFixed(2);
    summary.onlineRevenue = +summary.onlineRevenue.toFixed(2);

    await pool.query(
      `UPDATE shifts SET summary = $1, "updatedAt" = NOW() WHERE id = $2`,
      [JSON.stringify(summary), shiftId]
    );
  } catch (err) {
    console.error('updateShiftSummary error:', err);
  }
}
// PUT /api/orders/bulk-status — نقل أكتر من أوردر
routerOrders.put('/:id/timing', protect, async (req, res) => {
  try {
    const { event } = req.body;
    
    if (!event) 
      return res.status(400).json({ success: false, message: 'ابعت event (prep_start, ready, delivered)' });

    const validEvents = ['prep_start', 'ready', 'delivered'];
    if (!validEvents.includes(event))
      return res.status(400).json({ success: false, message: `event يبقى واحد من: ${validEvents.join(', ')}` });

    const order = await Order.findById(req.params.id);
    if (!order) 
      return res.status(404).json({ success: false, message: 'الأوردر مش موجود' });

    // الحصول على الـ timings الحالية
    const timings = order.timings || {};
    const now = new Date().toISOString();

    // تحديث الـ timing حسب الـ event
    let timingKey;
    if (event === 'prep_start') timingKey = 'prepstartat';
    if (event === 'ready') timingKey = 'readyat';
    if (event === 'delivered') timingKey = 'deliveredat';

    timings[timingKey] = now;

    const updatedOrder = await Order.update(order.id, { timings });
    
    res.json({ 
      success: true, 
      message: `تم تحديث ${event} بنجاح`,
      order: updatedOrder 
    });
  } catch (err) {
    console.error('Order timing error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});


export default routerOrders;