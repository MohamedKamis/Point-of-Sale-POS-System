import express from 'express';
import { pool } from '../db.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

// ─────────────────────────────────────────
// GET /api/reports/dashboard
// ─────────────────────────────────────────
router.get('/dashboard', protect, async (req, res) => {
  try {
    const now       = new Date();
    const todayStr  = now.toISOString().split('T')[0]; // 'YYYY-MM-DD'

    const [
      totalOrdersRes,
      todayOrdersRes,
      pendingOrdersRes,
      totalCustomersRes,
      menuItemsRes,
      totalRevenueRes,
      todayRevenueRes,
      ordersByTypeRes,
      ordersByStatusRes,
    ] = await Promise.all([

      // إجمالي الأوردرات
      pool.query(`SELECT COUNT(*) FROM orders`),

      // أوردرات اليوم
      pool.query(`
        SELECT COUNT(*) FROM orders
        WHERE DATE("createdAt") = $1
      `, [todayStr]),

      // أوردرات معلقة
      pool.query(`SELECT COUNT(*) FROM orders WHERE status = 'pending'`),

      // إجمالي العملاء
      pool.query(`SELECT COUNT(*) FROM customers`),

      // أصناف متاحة
      pool.query(`SELECT COUNT(*) FROM menu_items WHERE "isAvailable" = true`),

      // إجمالي الإيرادات الكلية
      pool.query(`
        SELECT COALESCE(SUM("totalAmount"), 0) AS total
        FROM orders
        WHERE status != 'cancelled'
          AND "isPaid" = true
      `),

      // إيرادات اليوم
      pool.query(`
        SELECT COALESCE(SUM("totalAmount"), 0) AS total
        FROM orders
        WHERE DATE("createdAt") = $1
          AND status != 'cancelled'
          AND "isPaid" = true
      `, [todayStr]),

      // توزيع نوع الأوردرات
      pool.query(`
        SELECT type AS "_id", COUNT(*) AS count
        FROM orders
        GROUP BY type
        ORDER BY count DESC
      `),

      // توزيع حالة الأوردرات
      pool.query(`
        SELECT status AS "_id", COUNT(*) AS count
        FROM orders
        GROUP BY status
        ORDER BY count DESC
      `),
    ]);

    res.json({
      success: true,
      stats: {
        totalOrders:    parseInt(totalOrdersRes.rows[0].count),
        todayOrders:    parseInt(todayOrdersRes.rows[0].count),
        pendingOrders:  parseInt(pendingOrdersRes.rows[0].count),
        totalCustomers: parseInt(totalCustomersRes.rows[0].count),
        menuItemsCount: parseInt(menuItemsRes.rows[0].count),
        totalRevenue:   parseFloat(totalRevenueRes.rows[0].total),
        todayRevenue:   parseFloat(todayRevenueRes.rows[0].total),
        ordersByType:   ordersByTypeRes.rows.map(r => ({
          _id:   r._id,
          count: parseInt(r.count),
        })),
        ordersByStatus: ordersByStatusRes.rows.map(r => ({
          _id:   r._id,
          count: parseInt(r.count),
        })),
      },
    });
  } catch (err) {
    console.error('dashboard error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────
// GET /api/reports/revenue?period=7
// ─────────────────────────────────────────
router.get('/revenue', protect, async (req, res) => {
  try {
    const days = parseInt(req.query.period) || 7;

    const result = await pool.query(`
      SELECT
        TO_CHAR("createdAt", 'YYYY-MM-DD') AS "_id",
        COALESCE(SUM("totalAmount"), 0)     AS revenue,
        COUNT(*)                            AS count
      FROM orders
      WHERE
        "createdAt" >= CURRENT_DATE - INTERVAL '${days} days'
        AND status   != 'cancelled'
        AND "isPaid"  = true
      GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD')
      ORDER BY "_id" ASC
    `);

    const revenue = result.rows.map(r => ({
      _id:     r._id,
      revenue: parseFloat(r.revenue),
      count:   parseInt(r.count),
    }));

    res.json({ success: true, revenue });
  } catch (err) {
    console.error('revenue error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────
// GET /api/reports/top-items
// ─────────────────────────────────────────
router.get('/top-items', protect, adminOnly, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        item->>'name'                                    AS "_id",
        SUM((item->>'quantity')::INTEGER)                AS "totalQuantity",
        SUM(
          (item->>'price')::DECIMAL *
          (item->>'quantity')::INTEGER
        )                                                AS "totalRevenue"
      FROM orders,
           LATERAL jsonb_array_elements(items) AS item
      WHERE status != 'cancelled'
      GROUP BY item->>'name'
      ORDER BY "totalQuantity" DESC
      LIMIT 10
    `);

    const topItems = result.rows.map(r => ({
      _id:           r._id,
      totalQuantity: parseInt(r.totalQuantity),
      totalRevenue:  parseFloat(r.totalRevenue),
    }));

    res.json({ success: true, topItems });
  } catch (err) {
    console.error('top-items error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────
// GET /api/reports/shift-summary/:shiftId (admin only)
// ─────────────────────────────────────────
router.get('/shift-summary/:shiftId', protect, adminOnly, async (req, res) => {
  try {
    const { shiftId } = req.params;

    const [ordersRes, byPaymentRes, giftsRes, discountsRes] = await Promise.all([

      // إجمالي الأوردرات المدفوعة في الوردية
      pool.query(`
        SELECT COUNT(*) AS count, COALESCE(SUM("totalAmount"), 0) AS total
        FROM orders
        WHERE "shiftId" = $1 AND "isPaid" = true AND "isGift" = false
      `, [shiftId]),

      // توزيع طرق الدفع
      pool.query(`
        SELECT "paymentMethod", COUNT(*) AS count, COALESCE(SUM("totalAmount"), 0) AS total
        FROM orders
        WHERE "shiftId" = $1 AND "isPaid" = true AND "isGift" = false
        GROUP BY "paymentMethod"
      `, [shiftId]),

      // الضيافة
      pool.query(`
        SELECT COUNT(*) AS count FROM orders
        WHERE "shiftId" = $1 AND "isGift" = true
      `, [shiftId]),

      // إجمالي الخصومات
      pool.query(`
        SELECT COALESCE(SUM((discount->>'amount')::DECIMAL), 0) AS total
        FROM orders
        WHERE "shiftId" = $1 AND discount->>'amount' IS NOT NULL
      `, [shiftId]),
    ]);

    const byPayment = {};
    byPaymentRes.rows.forEach(r => {
      byPayment[r.paymentMethod] = {
        count: parseInt(r.count),
        total: parseFloat(r.total),
      };
    });

    res.json({
      success: true,
      summary: {
        totalOrders:   parseInt(ordersRes.rows[0].count),
        totalRevenue:  parseFloat(ordersRes.rows[0].total),
        cashRevenue:   byPayment['cash']?.total   || 0,
        cardRevenue:   byPayment['card']?.total   || 0,
        onlineRevenue: byPayment['online']?.total || 0,
        giftOrders:    parseInt(giftsRes.rows[0].count),
        discountTotal: parseFloat(discountsRes.rows[0].total),
      },
    });
  } catch (err) {
    console.error('shift-summary error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────
// GET /api/reports/drawer-summary/:drawerId (admin only)  
// ─────────────────────────────────────────
router.get('/drawer-summary/:drawerId', protect, adminOnly, async (req, res) => {
  try {
    const { drawerId } = req.params;

    const result = await pool.query(`
      SELECT
        COUNT(*)                                                          AS "totalOrders",
        COALESCE(SUM("totalAmount"), 0)                                   AS "totalRevenue",
        COALESCE(SUM(CASE WHEN "paymentMethod"='cash'   THEN "totalAmount" END), 0) AS "cashRevenue",
        COALESCE(SUM(CASE WHEN "paymentMethod"='card'   THEN "totalAmount" END), 0) AS "cardRevenue",
        COALESCE(SUM(CASE WHEN "paymentMethod"='online' THEN "totalAmount" END), 0) AS "onlineRevenue",
        ARRAY_AGG("orderNumber" ORDER BY "createdAt") AS "orderNumbers"
      FROM orders
      WHERE "drawerId" = $1 AND "isPaid" = true
    `, [drawerId]);

    const row = result.rows[0];
    res.json({
      success: true,
      summary: {
        totalOrders:   parseInt(row.totalOrders),
        totalRevenue:  parseFloat(row.totalRevenue),
        cashRevenue:   parseFloat(row.cashRevenue),
        cardRevenue:   parseFloat(row.cardRevenue),
        onlineRevenue: parseFloat(row.onlineRevenue),
        orderNumbers:  row.orderNumbers?.filter(Boolean) || [],
      },
    });
  } catch (err) {
    console.error('drawer-summary error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;