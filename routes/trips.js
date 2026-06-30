// routes/trips.js
import express      from 'express';
import DeliveryTrip from '../models/trips.js';
import { protect, adminOnly } from '../middleware/auth.js';

const routerTrips = express.Router();

// ─────────────────────────────────────────────────────────
// GET /api/trips
// ?status=active|done  &riderId=1  &date=2026-04-07
// ─────────────────────────────────────────────────────────
routerTrips.get('/', protect, async (req, res) => {
  try {
    const { status, riderId, date } = req.query;
    const trips = await DeliveryTrip.findWithFilter({ status, riderId, date });
    res.json({ success: true, count: trips.length, trips });
  } catch (err) {
    console.error('Trips GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/trips/cashier-returns
// الأوردرات اللي رجعت للكاشير مش محصولة
// ?date=2026-04-07
// ─────────────────────────────────────────────────────────
routerTrips.get('/cashier-returns', protect, async (req, res) => {
  try {
    const { date } = req.query;
    const orders = await DeliveryTrip.getCashierReturns({ date });
    res.json({ success: true, count: orders.length, orders });
  } catch (err) {
    console.error('Trips cashier-returns error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/trips/daily-account/:riderId
// كشف حساب دليفري يومي
// ?date=2026-04-07
// ─────────────────────────────────────────────────────────
routerTrips.get('/daily-account/:riderId', protect, async (req, res) => {
  try {
    const { date } = req.query;
    const account = await DeliveryTrip.getDailyAccount(req.params.riderId, date);
    if (!account) {
      return res.json({ success: true, account: null, message: 'مفيش بيانات لهذا اليوم' });
    }
    res.json({ success: true, account });
  } catch (err) {
    console.error('Trips daily-account error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/trips/:id
// ─────────────────────────────────────────────────────────
routerTrips.get('/:id', protect, async (req, res) => {
  try {
    const trip = await DeliveryTrip.findById(req.params.id);
    if (!trip)
      return res.status(404).json({ success: false, message: 'الرحلة غير موجودة' });
    res.json({ success: true, trip });
  } catch (err) {
    console.error('Trips GET/:id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// POST /api/trips
// تحميل أوردرات على دليفري (إنشاء رحلة جديدة)
// body: { riderId, orderIds: [1,2,3], notes? }
// ─────────────────────────────────────────────────────────
routerTrips.post('/', protect, async (req, res) => {
  try {
    const { riderId, orderIds, notes } = req.body;

    if (!riderId)
      return res.status(400).json({ success: false, message: 'riderId مطلوب' });
    if (!Array.isArray(orderIds) || !orderIds.length)
      return res.status(400).json({ success: false, message: 'orderIds مطلوب (array)' });

    const trip = await DeliveryTrip.create({
      riderId:   parseInt(riderId),
      orderIds:  orderIds.map(Number),
      loadedBy:  req.user?.id || null,
      notes:     notes || ''
    });

    res.status(201).json({ success: true, trip });
  } catch (err) {
    console.error('Trips POST error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// PATCH /api/trips/:id/deliver/:orderId
// تسجيل تسليم أوردر للعميل
// ─────────────────────────────────────────────────────────
routerTrips.patch('/:id/deliver/:orderId', protect, async (req, res) => {
  try {
    console.log(req.params.id,req.params.orderId);
    
    const dto = await DeliveryTrip.markDelivered(
      parseInt(req.params.id),
      parseInt(req.params.orderId)
    );
    res.json({ success: true, message: 'تم تسجيل التسليم', tripOrder: dto });
  } catch (err) {
    console.error('Trips deliver error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// PATCH /api/trips/:id/collect/:orderId
// تسجيل دفع العميل للدليفري
// ─────────────────────────────────────────────────────────
// route - ابعت tripId و orderId زي ما هو
// routerTrips.patch('/:id/collect/:orderId', protect, async (req, res) => {
//   try {
//     const dto = await DeliveryTrip.markCustomerPaid(
//       parseInt(req.params.id),      // tripId
//       parseInt(req.params.orderId)  // orderId
//     );
//     res.json({ success: true, message: 'تم تسجيل الدفع', tripOrder: dto });
//   } catch (err) {
//     console.error('Trips collect error:', err);
//     res.status(400).json({ success: false, message: err.message });
//   }
// });

routerTrips.patch('/remove/:orderId', protect, async (req, res) => {
  try {
    const dto = await DeliveryTrip.removeOrder(
      parseInt(req.params.orderId)
    );
    res.json({ success: true, message: 'تم الحزف', tripOrder: dto });
  } catch (err) {
    console.error('Trips collect error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});
// بدّل الـ route
routerTrips.patch('/trip-orders/:tripOrderId/cashier-collect', protect, async (req, res) => {
  try {
    const dto = await DeliveryTrip.markCustomerPaid(
      parseInt(req.params.tripOrderId)
    );
    res.json({ success: true, message: 'تم تسجيل الدفع', tripOrder: dto });
  } catch (err) {
    console.error('Trips collect error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

routerTrips.patch('/:id/collect/:orderId', protect, async (req, res) => {
  try {
    const tripId  = parseInt(req.params.id);
    const orderId = parseInt(req.params.orderId);
    const { shiftId, drawerId } = req.body;

    // 1. سجّل الدفع في trip_orders + orders
    const dto = await DeliveryTrip.markCustomerPaid(tripId, orderId);

    // 2. لو في شيفت ودرج → سجّل transaction في الدرج
    if (shiftId && drawerId) {
      const { pool } = await import('../db.js');
      
      const { rows: [order] } = await pool.query(
        `SELECT "totalAmount", "orderNumber" FROM orders WHERE id = $1`,
        [dto.order_id]
      );

      if (order) {
        const Drawer = (await import('../models/Drawer.js')).default;
        
        await Drawer.addTransaction(drawerId, {
          shiftId:       parseInt(shiftId),
          orderId:       dto.order_id,
          amount:        parseFloat(order.totalAmount),
          paymentMethod: 'cash',
          staffId:       req.user?.id   || null,
          staffName:     req.user?.name || 'كاشير',
          type:          'in',
          note:          `تحصيل دليفري — أوردر #${order.orderNumber}`
        });

        // ربط الأوردر بالشيفت والدرج
        await pool.query(
          `UPDATE orders 
           SET "shiftId" = $1, "drawerId" = $2, "updatedAt" = NOW() 
           WHERE id = $3`,
          [shiftId, drawerId, dto.order_id]
        );
      }
    }

    res.json({ success: true, message: 'تم تسجيل الدفع', tripOrder: dto });
  } catch (err) {
    console.error('Trips collect error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});
// ─────────────────────────────────────────────────────────
// PATCH /api/trips/:id/end
// إنهاء الرحلة — مينفعش لو في أوردر مش اتسلم
// body: { returnType: 'waiting' | 'done' }
// ─────────────────────────────────────────────────────────
routerTrips.patch('/:id/end', protect, async (req, res) => {
  try {
    const { returnType } = req.body;

    if (!['waiting', 'done'].includes(returnType)) {
      return res.status(400).json({
        success: false,
        message: "returnType لازم يكون 'waiting' أو 'done'"
      });
    }

    const result = await DeliveryTrip.endTrip(
      parseInt(req.params.id),
      { returnType, loadedBy: req.user?.id || null }
    );

    res.json({
      success: true,
      message: result.uncollectedCount > 0
        ? `تم إنهاء الرحلة — ${result.uncollectedCount} أوردر رجع للكاشير`
        : 'تم إنهاء الرحلة بنجاح',
      ...result
    });
  } catch (err) {
    console.error('Trips end error:', err);
    // لو في أوردرات مش اتسلمت → 422
    res.status(err.message.includes('مينفعش') ? 422 : 400)
      .json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// POST /api/trips/settle/:riderId
// تسوية الكاشير مع الدليفري
// body: { date? }
// ─────────────────────────────────────────────────────────
routerTrips.post('/settle/:riderId', protect, async (req, res) => {
  try {
    const { date } = req.body;
    const result = await DeliveryTrip.settle(
      parseInt(req.params.riderId),
      { cashierId: req.user?.id || null, date }
    );
    res.json({
      success: true,
      message: `تم تسوية ${result.settledCount} أوردر — إجمالي ${result.totalCollected} ج`,
      ...result
    });
  } catch (err) {
    console.error('Trips settle error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});


export default routerTrips;