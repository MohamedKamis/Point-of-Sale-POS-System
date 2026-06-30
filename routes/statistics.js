// routes/statistics.js ✅
// جلب إحصائيات الأوردرات بناءً على فلاتر مرنة
import express from 'express';
import { pool } from '../db.js';
import { protect, adminOnly } from '../middleware/auth.js';

const statsRouter = express.Router();

// ═══════════════════════════════════════════════════════════════
// GET /api/statistics
// الفلاتر المتاحة (كلها optional — ممكن تبعت واحد أو أكتر):
//   ?date=2025-01-20          ← يوم معين
//   ?shiftId=5                ← شيفت معين
//   ?staffId=3                ← كاشير معين
//   ?drawerId=2               ← درج معين
//   ?type=delivery            ← نوع (delivery | pickup | dine-in)
//   ?orderNumber=2025-01-20-001 ← رقم أوردر معين
// ═══════════════════════════════════════════════════════════════

statsRouter.get('/', protect, async (req, res) => {
  try {
    const { date, shiftId, staffId, drawerId, type, orderNumber } = req.query;

    // ── بناء الـ WHERE ديناميكي ──────────────────────────────────
    const conditions = [];
    const params     = [];
    let   idx        = 1;

    if (date) {
      conditions.push(`DATE(o."createdAt") = $${idx++}`);
      params.push(date); // 'YYYY-MM-DD'
    }

    if (shiftId) {
      conditions.push(`o."shiftId" = $${idx++}`);
      params.push(parseInt(shiftId));
    }

    if (staffId) {
      conditions.push(`o."staffId" = $${idx++}`);
      params.push(parseInt(staffId));
    }

    if (drawerId) {
      conditions.push(`o."drawerId" = $${idx++}`);
      params.push(parseInt(drawerId));
    }

    if (type) {
      conditions.push(`o.type = $${idx++}`);
      params.push(type); // 'delivery' | 'pickup' | 'dine-in'
    }

    if (orderNumber) {
      conditions.push(`o."orderNumber" = $${idx++}`);
      params.push(orderNumber);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    // ── 1. جلب الأوردرات ─────────────────────────────────────────
    const ordersResult = await pool.query(
      `SELECT
         o.id,
         o."orderNumber",
         o.customer,
         o.items,
         o.type,
         o.status,
         o."totalAmount",
         o."deliveryFee",
         o."paymentMethod",
         o."isPaid",
         o."paidAt",
         o."isGift",
         o.discount,
         o.notes,
         o."shiftId",
         o."staffId",
         o."drawerId",
         o."tableNumber",
         o.timings,
         o."createdAt",
         o."updatedAt"
       FROM orders o
       ${whereClause}
       ORDER BY o."createdAt" DESC`,
      params
    );

    const orders = ordersResult.rows;

    // ── 2. الإحصائيات العامة ──────────────────────────────────────
    const statsResult = await pool.query(
      `SELECT
         COUNT(*)                                             AS "totalOrders",
         COUNT(*) FILTER (WHERE o."isPaid" = true)           AS "paidOrders",
         COUNT(*) FILTER (WHERE o."isPaid" = false)          AS "unpaidOrders",
         COUNT(*) FILTER (WHERE o."isGift" = true)           AS "giftOrders",
         COUNT(*) FILTER (WHERE o.status = 'cancelled')      AS "cancelledOrders",

         COALESCE(SUM(o."totalAmount") FILTER (WHERE o."isPaid" = true), 0)   AS "totalRevenue",
         COALESCE(AVG(o."totalAmount") FILTER (WHERE o."isPaid" = true), 0)   AS "avgOrderValue",

         COALESCE(SUM(o."totalAmount") FILTER (WHERE o."paymentMethod" = 'cash'   AND o."isPaid" = true), 0) AS "cashRevenue",
         COALESCE(SUM(o."totalAmount") FILTER (WHERE o."paymentMethod" = 'card'   AND o."isPaid" = true), 0) AS "cardRevenue",
         COALESCE(SUM(o."totalAmount") FILTER (WHERE o."paymentMethod" = 'online' AND o."isPaid" = true), 0) AS "onlineRevenue",

         COUNT(*) FILTER (WHERE o.type = 'delivery')  AS "deliveryCount",
         COUNT(*) FILTER (WHERE o.type = 'pickup')    AS "pickupCount",
         COUNT(*) FILTER (WHERE o.type = 'dine-in')   AS "dineInCount",

         COALESCE(SUM((o.discount->>'amount')::DECIMAL) FILTER (WHERE o.discount->>'amount' IS NOT NULL), 0) AS "totalDiscounts",
         COALESCE(SUM(o."deliveryFee") FILTER (WHERE o."isPaid" = true), 0) AS "totalDeliveryFees"

       FROM orders o
       ${whereClause}`,
      params
    );

    const stats = statsResult.rows[0];

    // ── 3. تقسيم per كاشير ───────────────────────────────────────
    const staffResult = await pool.query(
      `SELECT
         o."staffId",
         COUNT(*)                                                        AS "ordersCount",
         COALESCE(SUM(o."totalAmount") FILTER (WHERE o."isPaid" = true), 0) AS "revenue"
       FROM orders o
       ${whereClause}
       GROUP BY o."staffId"
       ORDER BY "revenue" DESC`,
      params
    );

    // ── 4. تقسيم per ساعة (مفيد لمعرفة أوقات الذروة) ────────────
    const hourlyResult = await pool.query(
      `SELECT
         EXTRACT(HOUR FROM o."createdAt")::INTEGER AS hour,
         COUNT(*)                                   AS "ordersCount",
         COALESCE(SUM(o."totalAmount") FILTER (WHERE o."isPaid" = true), 0) AS "revenue"
       FROM orders o
       ${whereClause}
       GROUP BY hour
       ORDER BY hour`,
      params
    );

    // ── الرد النهائي ─────────────────────────────────────────────
    res.json({
      success: true,

      // الفلاتر المستخدمة (عشان الفرونت يعرف إيه اللي تم تطبيقه)
      filters: { date, shiftId, staffId, drawerId, type, orderNumber },

      // الإحصائيات الإجمالية
      summary: {
        totalOrders:       parseInt(stats.totalOrders),
        paidOrders:        parseInt(stats.paidOrders),
        unpaidOrders:      parseInt(stats.unpaidOrders),
        giftOrders:        parseInt(stats.giftOrders),
        cancelledOrders:   parseInt(stats.cancelledOrders),

        totalRevenue:      parseFloat(stats.totalRevenue).toFixed(2),
        avgOrderValue:     parseFloat(stats.avgOrderValue).toFixed(2),
        totalDiscounts:    parseFloat(stats.totalDiscounts).toFixed(2),
        totalDeliveryFees: parseFloat(stats.totalDeliveryFees).toFixed(2),

        // تقسيم طرق الدفع
        paymentBreakdown: {
          cash:   parseFloat(stats.cashRevenue).toFixed(2),
          card:   parseFloat(stats.cardRevenue).toFixed(2),
          online: parseFloat(stats.onlineRevenue).toFixed(2),
        },

        // تقسيم أنواع الأوردرات
        typeBreakdown: {
          delivery: parseInt(stats.deliveryCount),
          pickup:   parseInt(stats.pickupCount),
          dineIn:   parseInt(stats.dineInCount),
        },
      },

      // تقرير الكاشيرين
      staffBreakdown: staffResult.rows.map(r => ({
        staffId:     r.staffId,
        ordersCount: parseInt(r.ordersCount),
        revenue:     parseFloat(r.revenue).toFixed(2),
      })),

      // توزيع الأوردرات على مدار الساعات
      hourlyBreakdown: hourlyResult.rows.map(r => ({
        hour:        r.hour,
        ordersCount: parseInt(r.ordersCount),
        revenue:     parseFloat(r.revenue).toFixed(2),
      })),

      // الأوردرات نفسها
      count:  orders.length,
      orders,
    });

  } catch (err) {
    console.error('Statistics GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default statsRouter;
