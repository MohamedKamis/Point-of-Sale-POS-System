// models/Drawer.js - Device-Based Shift + Multi-Staff ✅
// One Drawer Per Shift + Auto Triggers + JSONB
import { pool } from '../db.js';
import Shift from './Shift.js';

export default class Drawer {
  // ─── FIND CURRENT (لوردية معينة) ───────────────────────
  static async findCurrent(shiftId) {
    try {
      const result = await pool.query(`
        SELECT 
          d.*,
          s."deviceKey",
          dev.name as "deviceName"
        FROM drawers d
        JOIN shifts s ON d."shiftId" = s.id
        JOIN devices dev ON d."deviceId" = dev.id
        WHERE d."shiftId" = $1 AND d."isOpen" = true AND s."isOpen" = true
        LIMIT 1
      `, [shiftId]);
      return result.rows[0] || null;
    } catch (err) {
      console.error('Drawer.findCurrent error:', err);
      return null;
    }
  }

  // ─── FIND BY ID (مع Transactions و Staff Breakdown) ─────
  static async findByIdWithTransactions(id, recentOnly = true) {
    try {
      const drawerResult = await pool.query(`
        SELECT 
          d.*,
          dev.name as "deviceName",
          s."deviceKey"
        FROM drawers d
        JOIN devices dev ON d."deviceId" = dev.id
        JOIN shifts s ON d."shiftId" = s.id
        WHERE d.id = $1
      `, [id]);

      if (drawerResult.rows.length === 0) return null;

      const drawer = drawerResult.rows[0];

      // ✅ Transactions مع Staff (Multi-Staff)
      const txQuery = recentOnly 
        ? `ORDER BY "createdAt" DESC LIMIT 50`
        : `ORDER BY "createdAt" DESC`;

      const txResult = await pool.query(`
        SELECT 
          dt.*,
          u.name as "staffName"
        FROM drawer_transactions dt
        LEFT JOIN users u ON dt."staffId" = u.id
        WHERE dt."drawerId" = $1 ${txQuery}
      `, [id]);

      drawer.transactions = txResult.rows;
      
      // ✅ Staff Breakdown
      const staffResult = await pool.query(`
        SELECT 
          "staffId",
          "staffName",
          COUNT(*) as tx_count,
          SUM(amount) as total_amount
        FROM drawer_transactions 
        WHERE "drawerId" = $1
        GROUP BY "staffId", "staffName"
      `, [id]);
      
      drawer.staffBreakdown = staffResult.rows;

      return drawer;
    } catch (err) {
      console.error('Drawer.findByIdWithTransactions error:', err);
      return null;
    }
  }

  // ─── CREATE (تلقائي مع Shift - مش مطلوب يدوي) ──────────
  static async create(data) {
    try {
      // ✅ الدرج يتفتح تلقائي مع الوردية - للتوافق بس
      const result = await pool.query(`
        INSERT INTO drawers (
          "shiftId", "deviceId", "deviceKey", "deviceName", 
          "isOpen", "openedAt", "openCash"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `, [
        data.shiftId,
        data.deviceId,
        data.deviceKey,
        data.deviceName,
        true,
        new Date().toISOString(),
        parseFloat(data.openCash || 0)
      ]);
      return result.rows[0];
    } catch (err) {
      console.error('Drawer.create error:', err);
      throw err;
    }
  }

  // ─── ADD TRANSACTION (Multi-Staff + Shift Direct) ───────
  static async addTransaction(drawerId, data) {
    try {
      // ✅ فحص الدرج مفتوح
      const drawer = await Drawer.findByIdWithTransactions(drawerId, false);
      if (!drawer || !drawer.isOpen) {
        throw new Error('الدرج غير مفتوح');
      }

      const result = await pool.query(`
        INSERT INTO drawer_transactions (
          "drawerId", "shiftId", "orderId", "orderNumber",
          amount, "paymentMethod", "staffId", "staffName",
          type, note
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `, [
        drawerId,
        drawer.shiftId,           // ✅ Direct shiftId
        data.orderId || null,     // ✅ Optional
        data.orderNumber || null, // ✅ Auto-generated
        parseFloat(data.amount),
        data.paymentMethod,       // cash/card/online/gift
        parseInt(data.staffId),   // ✅ Multi-Staff إلزامي
        data.staffName,
        data.type || 'in',
        data.note || null
      ]);

      // ✅ الـ Trigger يحدث الـ summaries تلقائياً
      return result.rows[0];
    } catch (err) {
      console.error('Drawer.addTransaction error:', err);
      throw err;
    }
  }
static async getBalance(drawerId) {
  try {
    const result = await pool.query(`
      SELECT 
        COALESCE(SUM(CASE WHEN type = 'in' THEN amount ELSE -amount END), 0) as balance
      FROM drawer_transactions
      WHERE "drawerId" = $1
    `, [drawerId]);
    return parseFloat(result.rows[0].balance);
  } catch (err) {
    console.error('Drawer.getBalance error:', err);
    return 0;
  }
}
  // ─── GET TRANSACTIONS (مع فلاتر) ────────────────────────
  static async getTransactions(drawerId, filters = {}) {
    try {
      let query = `
        SELECT 
          dt.*,
          u.name as "staffName",
          o."orderNumber" as "fullOrderNumber"
        FROM drawer_transactions dt
        LEFT JOIN users u ON dt."staffId" = u.id
        LEFT JOIN orders o ON dt."orderId" = o.id
        WHERE dt."drawerId" = $1
      `;
      const params = [drawerId];
      let paramIndex = 2;

      if (filters.staffId) {
        query += ` AND dt."staffId" = $${paramIndex}`;
        params.push(parseInt(filters.staffId));
        paramIndex++;
      }

      if (filters.dateFrom) {
        query += ` AND dt."createdAt" >= $${paramIndex}`;
        params.push(filters.dateFrom);
        paramIndex++;
      }

      if (filters.dateTo) {
        query += ` AND dt."createdAt" <= $${paramIndex}`;
        params.push(filters.dateTo);
        paramIndex++;
      }

      if (filters.paymentMethod) {
        query += ` AND dt."paymentMethod" = $${paramIndex}`;
        params.push(filters.paymentMethod);
        paramIndex++;
      }

      query += ` ORDER BY dt."createdAt" DESC LIMIT 100`;

      const result = await pool.query(query, params);
      return result.rows;
    } catch (err) {
      console.error('Drawer.getTransactions error:', err);
      return [];
    }
  }

  // ─── CLOSE DRAWER ───────────────────────────────────────
  static async close(drawerId) {
    try {
      const result = await pool.query(`
        UPDATE drawers 
        SET "isOpen" = false, "closedAt" = CURRENT_TIMESTAMP
        WHERE id = $1 AND "isOpen" = true
        RETURNING *
      `, [drawerId]);
      
      return result.rows[0] || null;
    } catch (err) {
      console.error('Drawer.close error:', err);
      throw err;
    }
  }

  // ─── GET SUMMARY (من الـ JSONB) ─────────────────────────
  static async getSummary(drawerId) {
    try {
      const result = await pool.query(
        `SELECT summary FROM drawers WHERE id = $1`,
        [drawerId]
      );
      return result.rows[0]?.summary || {};
    } catch (err) {
      console.error('Drawer.getSummary error:', err);
      return {};
    }
  }

  // ─── FIND ALL OPEN ──────────────────────────────────────
  static async findAllOpen() {
    try {
      const result = await pool.query(`
        SELECT 
          d.*,
          dev.name as "deviceName",
          s.id as "shiftId"
        FROM drawers d
        JOIN devices dev ON d."deviceId" = dev.id
        JOIN shifts s ON d."shiftId" = s.id
        WHERE d."isOpen" = true AND s."isOpen" = true
        ORDER BY d."openedAt" DESC
      `);
      return result.rows;
    } catch (err) {
      console.error('Drawer.findAllOpen error:', err);
      return [];
    }
  }
  static async findDrawers(id) {
  try {
    const result = await pool.query(`
      SELECT * FROM drawers WHERE id = $1  -- ✅ ضفنا *
    `, [id]);
    return result.rows[0] || null;  // ✅ object مش array
  } catch (err) {
    console.error('Drawer.findDrawers error:', err);
    return null;
  }
}
}