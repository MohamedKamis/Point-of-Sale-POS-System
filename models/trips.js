// models/DeliveryTrip.js
import { pool } from '../db.js';

export default class DeliveryTrip {

  // ─── جيب كل الرحلات مع فلتر ───────────────────────────────
  static async findWithFilter({ status, riderId, date } = {}) {
    const conditions = [];
    const values = [];
    let i = 1;

    if (status)  { conditions.push(`t.status = $${i++}`);          values.push(status); }
    if (riderId) { conditions.push(`t.rider_id = $${i++}`);        values.push(riderId); }

    // date=today → نحسبه بتوقيت القاهرة
    if (date) {
      const d = date === 'today'
        ? new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
        : date;
      conditions.push(`DATE(t.loaded_at AT TIME ZONE 'Africa/Cairo') = $${i++}`);
      values.push(d);
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const { rows } = await pool.query(`
      SELECT
        t.*,
        r.name      AS rider_name,
        r.phone     AS rider_phone,
        r.photo_url AS rider_photo,

        COUNT(dto.id)                                                     AS total_orders,
        COUNT(dto.delivered_at)                                           AS delivered_count,
        COUNT(dto.customer_paid_at)                                       AS collected_count,
        COUNT(CASE WHEN dto.trip_status = 'cashier_return' THEN 1 END)   AS cashier_return_count,
        COALESCE(SUM(o."totalAmount"), 0)                                 AS total_amount,
        COALESCE(SUM(CASE WHEN dto.customer_paid_at IS NOT NULL
          THEN o."totalAmount" ELSE 0 END), 0)                           AS collected_amount,
        COALESCE(SUM(CASE WHEN dto.settled_at IS NOT NULL
          THEN o."totalAmount" ELSE 0 END), 0)                           AS settled_amount,

        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'id',               dto.id,
              'trip_id',          dto.trip_id,
              'order_id',         dto.order_id,
              'loaded_at',        dto.loaded_at,
              'delivered_at',     dto.delivered_at,
              'customer_paid_at', dto.customer_paid_at,
              'settled_at',       dto.settled_at,
              'trip_status',      dto.trip_status,
              'notes',            dto.notes,
              'orderNumber',      o."orderNumber",
              'totalAmount',      o."totalAmount",
              'customer',         o.customer,
              'items',            o.items,
              'paymentMethod',    o."paymentMethod",
              'timings',          o.timings
            ) ORDER BY dto.created_at ASC
          ) FILTER (WHERE dto.id IS NOT NULL),
          '[]'
        ) AS orders

      FROM delivery_trips t
      JOIN riders r ON r.id = t.rider_id
      LEFT JOIN delivery_trip_orders dto ON dto.trip_id = t.id
      LEFT JOIN orders o ON o.id = dto.order_id
      ${where}
      GROUP BY t.id, r.name, r.phone, r.photo_url
      ORDER BY t.loaded_at DESC
    `, values);

    return rows;
  }

  // ─── رحلة واحدة بالتفاصيل الكاملة ────────────────────────
  static async findById(id) {
    const { rows: [trip] } = await pool.query(`
      SELECT t.*, r.name AS rider_name, r.phone AS rider_phone, r.photo_url AS rider_photo
      FROM delivery_trips t
      JOIN riders r ON r.id = t.rider_id
      WHERE t.id = $1
    `, [id]);

    if (!trip) return null;

    const { rows: orders } = await pool.query(`
      SELECT
        dto.*,
        o."orderNumber",
        o."totalAmount",
        o.customer,
        o.items,
        o."paymentMethod",
        o.timings
      FROM delivery_trip_orders dto
      JOIN orders o ON o.id = dto.order_id
      WHERE dto.trip_id = $1
      ORDER BY dto.created_at ASC
    `, [id]);

    return { ...trip, orders };
  }

  // ─── إنشاء رحلة جديدة ─────────────────────────────────────
  static async create({ riderId, orderIds, loadedBy = null, notes = '' }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // تأكد إن الدليفري مش في رحلة نشطة
      const { rows: active } = await client.query(
        `SELECT id FROM delivery_trips WHERE rider_id = $1 AND status = 'active'`,
        [riderId]
      );
      if (active.length) throw new Error('الدليفري في رحلة نشطة — لازم ينهيها الأول');

      // تأكد إن الأوردرات ready
      const { rows: ordersCheck } = await client.query(
        `SELECT id, status, trip_id FROM orders WHERE id = ANY($1)`,
        [orderIds]
      );
      for (const o of ordersCheck) {
        if (o.trip_id) throw new Error(`أوردر #${o.id} محمّل على رحلة تانية`);
        if (o.status !== 'ready') throw new Error(`أوردر #${o.id} مش جاهز للتوصيل`);
      }

      const now = new Date();
      const { rows: [trip] } = await client.query(`
        INSERT INTO delivery_trips (rider_id, loaded_at, loaded_by, status, notes)
        VALUES ($1, $2, $3, 'active', $4)
        RETURNING *
      `, [riderId, now, loadedBy, notes]);

      for (const orderId of orderIds) {
        await client.query(`
          INSERT INTO delivery_trip_orders (trip_id, order_id, loaded_at, trip_status)
          VALUES ($1, $2, $3, 'on_trip')
        `, [trip.id, orderId, now]);

        const timingsRes = await client.query(
          `SELECT timings FROM orders WHERE id = $1`, [orderId]
        );
        const timings = timingsRes.rows[0]?.timings || {};
        timings.loadedAt = now.toISOString();

        await client.query(`
          UPDATE orders
          SET status = 'delivered', trip_id = $1, timings = $2, "updatedAt" = NOW()
          WHERE id = $3
        `, [trip.id, JSON.stringify(timings), orderId]);
      }

      await client.query('COMMIT');
      return DeliveryTrip.findById(trip.id);

    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // ─── تسجيل تسليم أوردر للعميل (يدوي) ────────────────────
  static async markDelivered(tripId, dtoId) {
    const now = new Date();

    const { rows: [dto] } = await pool.query(`
      UPDATE delivery_trip_orders
      SET delivered_at = $1, trip_status = 'delivered'
      WHERE id = $2 AND trip_id = $3 AND delivered_at IS NULL
      RETURNING *
    `, [now, dtoId, tripId]);

    if (!dto) throw new Error('الأوردر مش موجود في الرحلة دي أو اتسلّم قبل كده');

    const { rows: [o] } = await pool.query(
      `SELECT timings FROM orders WHERE id = $1`, [dto.order_id]
    );
    const timings = o?.timings || {};
    timings.deliveredAt = now.toISOString();
    await pool.query(
      `UPDATE orders SET timings = $1, "updatedAt" = NOW() WHERE id = $2`,
      [JSON.stringify(timings), dto.order_id]
    );

    return dto;
  }

  // ─── تسجيل دفع العميل ────────────────────────────────────
  static async markCustomerPaid(tripId, dtoId) {
    const now = new Date();

    const { rows: [check] } = await pool.query(
      `SELECT id, order_id, delivered_at, customer_paid_at
       FROM delivery_trip_orders
       WHERE trip_id = $1 AND id = $2`,
      [tripId, dtoId]
    );

    if (!check) throw new Error('الأوردر مش موجود في الرحلة دي');
    if (!check.delivered_at) throw new Error('لازم يتسلّم الأوردر الأول');
    if (check.customer_paid_at) throw new Error('الأوردر مدفوع مسبقاً');

    const { rows: [dto] } = await pool.query(`
      UPDATE delivery_trip_orders
      SET customer_paid_at = $1, trip_status = 'collected'
      WHERE trip_id = $2 AND id = $3
      RETURNING *
    `, [now, tripId, dtoId]);

    const { rows: [o] } = await pool.query(
      `SELECT timings FROM orders WHERE id = $1`, [dto.order_id]
    );
    const timings = o?.timings || {};
    timings.customerPaidAt = now.toISOString();
    await pool.query(
      `UPDATE orders SET timings = $1, "isPaid" = true, "paidAt" = $2, "updatedAt" = NOW() WHERE id = $3`,
      [JSON.stringify(timings), now, dto.order_id]
    );

    return dto;
  }

  // ─── إنهاء الرحلة (بدون شرط تسليم — كل الأوردرات بتتسجل delivered أوتوماتيك) ──
  static async endTrip(tripId, { returnType, loadedBy = null } = {}) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const now = new Date();

      // 1. سجّل delivered لكل الأوردرات اللي لسه مش اتسلمت
      const { rows: notDelivered } = await client.query(`
        SELECT id, order_id FROM delivery_trip_orders
        WHERE trip_id = $1 AND delivered_at IS NULL
      `, [tripId]);

      for (const dto of notDelivered) {
        await client.query(`
          UPDATE delivery_trip_orders
          SET delivered_at = $1, trip_status = 'delivered'
          WHERE id = $2
        `, [now, dto.id]);

        const { rows: [o] } = await client.query(
          `SELECT timings FROM orders WHERE id = $1`, [dto.order_id]
        );
        const timings = o?.timings || {};
        timings.deliveredAt = now.toISOString();
        await client.query(
          `UPDATE orders SET timings = $1, "updatedAt" = NOW() WHERE id = $2`,
          [JSON.stringify(timings), dto.order_id]
        );
      }

      // 2. الأوردرات اللي اتسلمت بس مش محصولة → cashier_return
      const { rows: uncollected } = await client.query(`
        UPDATE delivery_trip_orders
        SET trip_status = 'cashier_return'
        WHERE trip_id = $1 AND delivered_at IS NOT NULL AND customer_paid_at IS NULL
        RETURNING order_id
      `, [tripId]);

      for (const { order_id } of uncollected) {
        const { rows: [o] } = await client.query(
          `SELECT timings FROM orders WHERE id = $1`, [order_id]
        );
        const timings = o?.timings || {};
        timings.returnedToCashierAt = now.toISOString();
        await client.query(
          `UPDATE orders SET timings = $1, "updatedAt" = NOW() WHERE id = $2`,
          [JSON.stringify(timings), order_id]
        );
      }

      // 3. إنهاء الرحلة
      const { rows: [trip] } = await client.query(`
        UPDATE delivery_trips
        SET status = 'done', returned_at = $1, return_type = $2, updated_at = NOW()
        WHERE id = $3 AND status = 'active'
        RETURNING *
      `, [now, returnType, tripId]);

      if (!trip) throw new Error('الرحلة مش موجودة أو منتهية مسبقاً');

      // 4. حدّث queue_position — الدليفري ده يروح آخر الدور
      if (returnType === 'waiting') {
        // جيب أعلى queue_position موجود
        const { rows: [maxRow] } = await client.query(
          `SELECT COALESCE(MAX(queue_position), 0) AS mx FROM riders WHERE is_active = true`
        );
        await client.query(
          `UPDATE riders SET queue_position = $1 WHERE id = $2`,
          [Number(maxRow.mx) + 1, trip.rider_id]
        );
      } else {
        // done = انتهى يومه → يخرج من الدور
        await client.query(
          `UPDATE riders SET queue_position = NULL WHERE id = $1`,
          [trip.rider_id]
        );
      }

      await client.query('COMMIT');
      return {
        trip,
        autoDeliveredCount: notDelivered.length,
        uncollectedCount:   uncollected.length,
        uncollectedOrders:  uncollected.map(r => r.order_id)
      };

    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // ─── تسوية الكاشير مع الدليفري (تشمل cashier_return) ─────
  static async settle(riderId, { cashierId = null, date = null } = {}) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const settleDate = date || new Date().toLocaleDateString('en-CA', {
        timeZone: 'Africa/Cairo'
      });

      // جيب الأوردرات: collected + cashier_return — كلها غير مسوّاة
      const { rows: toSettle } = await client.query(`
        SELECT dto.id AS dto_id, dto.order_id, dto.trip_status, o."totalAmount"
        FROM delivery_trip_orders dto
        JOIN delivery_trips t ON t.id = dto.trip_id
        JOIN orders o ON o.id = dto.order_id
        WHERE t.rider_id = $1
          AND TO_CHAR(t.loaded_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD') = $2
          AND dto.settled_at IS NULL
          AND dto.delivered_at IS NOT NULL
          AND dto.trip_status IN ('collected', 'cashier_return')
      `, [riderId, settleDate]);

      if (!toSettle.length) throw new Error('مفيش أوردرات تحتاج تسوية');

      const now = new Date();

      // حساب الإجمالي — cashier_return محصولة من الكاشير فعلاً فبتتحسب
      const totalCollected = toSettle
        .filter(r => r.trip_status === 'collected')
        .reduce((s, r) => s + parseFloat(r.totalAmount), 0);

      const totalCashierReturn = toSettle
        .filter(r => r.trip_status === 'cashier_return')
        .reduce((s, r) => s + parseFloat(r.totalAmount), 0);

      const totalSettled = totalCollected + totalCashierReturn;

      const dtoIds = toSettle.map(r => r.dto_id);
      await client.query(`
        UPDATE delivery_trip_orders
        SET settled_at = $1, trip_status = 'settled', updated_at = NOW()
        WHERE id = ANY($2)
      `, [now, dtoIds]);

      for (const { order_id } of toSettle) {
        const { rows: [o] } = await client.query(
          `SELECT timings FROM orders WHERE id = $1`, [order_id]
        );
        const timings = o?.timings || {};
        timings.settledAt = now.toISOString();
        await client.query(
          `UPDATE orders SET timings = $1, "updatedAt" = NOW() WHERE id = $2`,
          [JSON.stringify(timings), order_id]
        );
      }

      const { rows: [settlement] } = await client.query(`
        INSERT INTO delivery_settlements
          (rider_id, cashier_id, settlement_date, total_collected, total_paid, status, completed_at)
        VALUES ($1, $2, $3, $4, $4, 'completed', $5)
        RETURNING *
      `, [riderId, cashierId, settleDate, totalSettled.toFixed(2), now]);

      // بعد التسوية — لو الدليفري عمل done يبقى خلاص مفيش queue
      await client.query(
        `UPDATE riders SET queue_position = NULL WHERE id = $1 AND queue_position IS NULL`,
        [riderId]
      );

      await client.query('COMMIT');
      return {
        settlement,
        settledCount:       toSettle.length,
        totalCollected:     totalCollected,
        totalCashierReturn: totalCashierReturn,
        totalSettled:       totalSettled
      };

    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // ─── أوردرات راجعة للكاشير ────────────────────────────────
  static async getCashierReturns({ date = null } = {}) {
    const { rows } = await pool.query(`
      SELECT
        dto.id          AS dto_id,
        dto.order_id,
        dto.delivered_at,
        dto.trip_id,
        o."orderNumber",
        o."totalAmount",
        o.customer,
        o.timings,
        r.name  AS rider_name,
        r.phone AS rider_phone
      FROM delivery_trip_orders dto
      JOIN delivery_trips t ON t.id = dto.trip_id
      JOIN orders o ON o.id = dto.order_id
      JOIN riders r ON r.id = t.rider_id
      WHERE dto.trip_status = 'cashier_return'
      ORDER BY dto.delivered_at DESC
    `);
    return rows;
  }

  // ─── ملخص يومي لدليفري معين ───────────────────────────────
  static async getDailyAccount(riderId, date = null) {
    const d = date || new Date().toISOString().split('T')[0];
    const { rows: [account] } = await pool.query(`
      SELECT * FROM v_rider_daily_account
      WHERE rider_id = $1 AND work_date = $2
    `, [riderId, d]);
    return account || null;
  }

  // ─── حذف أوردر ────────────────────────────────────────────
  static async removeOrder(orderId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM delivery_trip_orders WHERE order_id = $1`, [orderId]);
      const result = await client.query(`DELETE FROM orders WHERE id = $1 RETURNING id`, [orderId]);
      await client.query('COMMIT');
      return result.rows.length > 0;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}