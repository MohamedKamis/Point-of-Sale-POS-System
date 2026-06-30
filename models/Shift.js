// models/Shift.js - Device-Based Shift System ✅
// Multi-Staff + Per-Device + JSONB + Views Integration
import { pool } from '../db.js';
import Device from './Device.js';

export default class Shift {
  // ─── FIND OPEN SHIFTS (كل الأجهزة) ─────────────────────
  static async findOpen() {
    try {
      const result = await pool.query(`
        SELECT * FROM current_shifts 
        ORDER BY "openedAt" DESC
      `);
      return result.rows;
    } catch (err) {
      console.error('Shift.findOpen error:', err);
      return [];
    }
  }

  // ─── FIND ALL (مع تفاصيل الأجهزة) ──────────────────────
  static async findAll(limit = 50) {
    try {
      const result = await pool.query(`
        SELECT 
          s.*,
          d.name as "deviceName",
          opener.name as "openedByName"
        FROM shifts s
        JOIN devices d ON s."deviceId" = d.id
        LEFT JOIN users opener ON s."openedBy" = opener.id
        ORDER BY s."openedAt" DESC
        LIMIT $1
      `, [limit]);
      return result.rows;
    } catch (err) {
      console.error('Shift.findAll error:', err);
      return [];
    }
  }

  // ─── FIND BY DEVICE (ورديات جهاز معين) ─────────────────
  static async findByDevice(deviceKey, limit = 10) {
    try {
      const result = await pool.query(`
        SELECT 
          s.*,
          d.name as "deviceName"
        FROM shifts s
        JOIN devices d ON s."deviceId" = d.id
        WHERE s."deviceKey" = $1
        ORDER BY s."openedAt" DESC
        LIMIT $2
      `, [deviceKey, limit]);
      return result.rows;
    } catch (err) {
      console.error('Shift.findByDevice error:', err);
      return [];
    }
  }

  // ─── FIND BY ID (مع بيانات كاملة) ──────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(`
        SELECT 
          s.*,
          d.name as "deviceName",
          opener.name as "openedByName",
          closer.name as "closedByName",
          dr.summary as "drawerSummary",
          ssr.staff_report
        FROM shifts s
        JOIN devices d ON s."deviceId" = d.id
        LEFT JOIN users opener ON s."openedBy" = opener.id
        LEFT JOIN users closer ON s."closedBy" = closer.id
        LEFT JOIN drawers dr ON s.id = dr."shiftId"
        LEFT JOIN LATERAL (
          SELECT jsonb_agg(row_to_json(t)) as staff_report
          FROM shift_staff_report t WHERE t."shiftId" = s.id
        ) ssr ON true
        WHERE s.id = $1
      `, [id]);
      return result.rows[0] || null;
    } catch (err) {
      console.error('Shift.findById error:', err);
      return null;
    }
  }

  // ─── CREATE (Device-Based - وردية لكل جهاز) ────────────
  static async create(data) {
    try {
      const { openedBy, openCash = 0, deviceKey } = data;
      
      // ✅ فحص الجهاز
      const device = await Device.findByKey(deviceKey);
      if (!device) {
        throw new Error('الجهاز غير موجود أو غير مفعل');
      }

      // ✅ فحص عدم وجود وردية مفتوحة للجهاز ده
      const hasOpenShift = await Device.hasOpenShift(deviceKey);
      if (hasOpenShift) {
        throw new Error('وردية مفتوحة بالفعل لهذا الجهاز');
      }

      const result = await pool.query(`
        INSERT INTO shifts (
          "deviceId", "deviceKey", "openedBy", "openCash"
        ) VALUES ($1, $2, $3, $4)
        RETURNING id, "deviceId", "deviceKey", "openedBy", "openCash", 
                  "openedAt", "isOpen", summary
      `, [device.id, deviceKey, openedBy, parseFloat(openCash)]);

      const shift = result.rows[0];
      
      // ✅ إنشاء درج تلقائي
      await pool.query(`
        INSERT INTO drawers ("shiftId", "deviceId", "deviceKey", "deviceName", "openCash")
        VALUES ($1, $2, $3, $4, $5)
      `, [shift.id, device.id, deviceKey, device.name, parseFloat(openCash)]);

      return await Shift.findById(shift.id);
    } catch (err) {
      console.error('Shift.create error:', err);
      throw err;
    }
  }

  // ─── CLOSE SHIFT ────────────────────────────────────────
  static async close(id, closedBy) {
    try {
      const result = await pool.query(`
        WITH updated_shift AS (
          UPDATE shifts 
          SET "closedBy" = $2, "closedAt" = CURRENT_TIMESTAMP, "isOpen" = false
          WHERE id = $1 AND "isOpen" = true
          RETURNING *
        ),
        updated_drawer AS (
          UPDATE drawers 
          SET "isOpen" = false, "closedAt" = CURRENT_TIMESTAMP
          WHERE "shiftId" = $1
          RETURNING *
        )
        SELECT * FROM updated_shift, updated_drawer
      `, [id, closedBy]);

      if (result.rows.length === 0) {
        throw new Error('الوردية غير موجودة أو مغلقة بالفعل');
      }

      return result.rows[0];
    } catch (err) {
      console.error('Shift.close error:', err);
      throw err;
    }
  }

  // ─── GET STAFF BREAKDOWN (Multi-Staff) ──────────────────
  static async getStaffBreakdown(shiftId) {
    try {
      const result = await pool.query(`
        SELECT * FROM shift_staff_report 
        WHERE "shiftId" = $1
        ORDER BY net_revenue DESC
      `, [shiftId]);
      return result.rows;
    } catch (err) {
      console.error('Shift.getStaffBreakdown error:', err);
      return [];
    }
  }

  // ─── ADD TRANSACTION (محدث لـ Multi-Staff) ──────────────
  static async addTransaction(shiftId, staffId, transactionData) {
    try {
      const shift = await Shift.findById(shiftId);
      if (!shift || !shift.isOpen) {
        throw new Error('الوردية غير مفتوحة');
      }

      const drawer = await pool.query(
        `SELECT id FROM drawers WHERE "shiftId" = $1`, [shiftId]
      );

      if (drawer.rows.length === 0) {
        throw new Error('الدرج غير موجود');
      }

      const result = await pool.query(`
        INSERT INTO drawer_transactions (
          "drawerId", "shiftId", "orderId", "orderNumber",
          amount, "paymentMethod", "staffId", "staffName",
          type, note
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `, [
        drawer.rows[0].id,
        shiftId,
        transactionData.orderId || null,
        transactionData.orderNumber || null, // ✅ Auto-generated
        parseFloat(transactionData.amount),
        transactionData.paymentMethod,
        staffId, // ✅ Multi-Staff
        transactionData.staffName,
        transactionData.type || 'in',
        transactionData.note || null
      ]);

      // ✅ الـ Trigger يحدث الـ summary تلقائياً
      return result.rows[0];
    } catch (err) {
      console.error('Shift.addTransaction error:', err);
      throw err;
    }
  }

  // ─── CHECK DEVICE SHIFT STATUS ──────────────────────────
  static async getDeviceShiftStatus(deviceKey) {
    try {
      return await Device.getCurrentShift(deviceKey);
    } catch (err) {
      console.error('Shift.getDeviceShiftStatus error:', err);
      return null;
    }
  }
}