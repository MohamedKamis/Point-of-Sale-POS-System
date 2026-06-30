// models/Device.js - Device-Based Shift System ✅
// دعم Multi-Staff + Auto orderNumber + JSONB Summaries
import { pool } from '../db.js';
import crypto from 'crypto';

export default class Device {
  // ─── GENERATE DEVICE KEY ────────────────────────────────
  static generateDeviceKey() {
    return 'KM-' + crypto.randomBytes(8).toString('hex').toUpperCase();
  }

  // ─── FIND BY ID (مع بيانات الوردية) ────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(`
        SELECT 
          d.*,
          u.name as "lastUsedByName",
          COALESCE(cs.shift_id, 0) as "currentShiftId",
          cs.device_name,
          cs."openCash" as "currentShiftOpenCash",
          cs.summary as "currentShiftSummary"
        FROM devices d 
        LEFT JOIN users u ON d."lastUsedBy" = u.id
        LEFT JOIN current_shifts cs ON d.id = cs."deviceId"
        WHERE d.id = $1
      `, [id]);
      return result.rows[0] || null;
    } catch (err) {
      console.error('Device.findById error:', err);
      return null;
    }
  }

  // ─── FIND BY KEY (مع الوردية الحالية) ─────────────────
  static async findByKey(deviceKey) {
    try {
      const result = await pool.query(`
        SELECT 
          d.id, d.name, d.location, d."deviceKey", d."isActive", 
          d."lastSeenAt", d."lastUsedBy",
          COALESCE(cs.shift_id, 0) as "currentShiftId",
          cs.device_name,
          cs."isOpen" as "shiftIsOpen",
          cs."openCash" as "shiftOpenCash"
        FROM devices d
        LEFT JOIN current_shifts cs ON d."deviceKey" = cs."deviceKey"
        WHERE d."deviceKey" = $1 AND d."isActive" = true
      `, [deviceKey]);
      return result.rows[0] || null;
    } catch (err) {
      console.error('Device.findByKey error:', err);
      return null;
    }
  }

  // ─── FIND ALL (مع حالة الورديات) ──────────────────────
  static async findAll() {
    try {
      const result = await pool.query(`
        SELECT 
          d.id, d.name, d.location, d."deviceKey", d."isActive", 
          d."lastSeenAt", d."lastUsedBy",
          COALESCE(cs.shift_id, 0) as "currentShiftId",
          cs.device_name,
          cs."isOpen" as "shiftIsOpen",
          cs."openCash" as "shiftOpenCash"
        FROM devices d
        LEFT JOIN current_shifts cs ON d.id = cs."deviceId"
        ORDER BY d."createdAt" DESC
      `);
      return result.rows;
    } catch (err) {
      console.error('Device.findAll error:', err);
      return [];
    }
  }

  // ─── CREATE ─────────────────────────────────────────────
  static async create(data) {
    try {
      const deviceKey = Device.generateDeviceKey();
      
      const result = await pool.query(
        `INSERT INTO devices (name, "deviceKey", location, "isActive")
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [data.name, deviceKey, data.location || null, true]
      );
      
      return { ...result.rows[0], deviceKey };
    } catch (err) {
      console.error('Device.create error:', err);
      throw err;
    }
  }

  // ─── UPDATE (محدث ومُصحح) ───────────────────────────────
  static async update(id, data) {
    try {
      const setClauses = [];
      const values = [];
      let paramIndex = 1;

      if (data.name !== undefined) {
        setClauses.push(`name = $${paramIndex}`);
        values.push(data.name);
        paramIndex++;
      }

      if (data.location !== undefined) {
        setClauses.push(`location = $${paramIndex}`);
        values.push(data.location);
        paramIndex++;
      }

      if (data.isActive !== undefined) {
        setClauses.push(`"isActive" = $${paramIndex}`);
        values.push(Boolean(data.isActive));
        paramIndex++;
      }

      if (data.lastSeenAt !== undefined) {
        setClauses.push(`"lastSeenAt" = $${paramIndex}`);
        values.push(data.lastSeenAt);
        paramIndex++;
      }

      if (data.lastUsedBy !== undefined) {
        setClauses.push(`"lastUsedBy" = $${paramIndex}`);
        values.push(parseInt(data.lastUsedBy));
        paramIndex++;
      }

      // دائماً تحديث updatedAt
      setClauses.push(`"updatedAt" = $${paramIndex}`);
      values.push(new Date().toISOString());
      paramIndex++;

      // id في الآخر
      values.push(id);

      if (setClauses.length === 0) {
        throw new Error('No valid fields to update');
      }

      const result = await pool.query(
        `UPDATE devices SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
        values
      );

      return result.rows[0];
    } catch (err) {
      console.error('Device.update error:', err);
      throw err;
    }
  }

  // ─── DELETE ─────────────────────────────────────────────
  static async delete(id) {
    try {
      const result = await pool.query(
        `DELETE FROM devices WHERE id = $1 RETURNING id, name, "deviceKey"`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Device.delete error:', err);
      throw err;
    }
  }

  // ─── ENABLE ─────────────────────────────────────────────
  static async enable(id) {
    try {
      const result = await pool.query(
        `UPDATE devices 
         SET "isActive" = true, "updatedAt" = CURRENT_TIMESTAMP
         WHERE id = $1 
         RETURNING *`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Device.enable error:', err);
      throw err;
    }
  }

  // ─── GET CURRENT SHIFT ──────────────────────────────────
  static async getCurrentShift(deviceKey) {
    try {
      const result = await pool.query(`
        SELECT 
          s.*,
          d.name as "deviceName",
          dr.id as "drawerId",
          dr.summary as "drawerSummary"
        FROM shifts s
        JOIN devices d ON s."deviceId" = d.id
        LEFT JOIN drawers dr ON s.id = dr."shiftId"
        WHERE s."deviceKey" = $1 AND s."isOpen" = true
      `, [deviceKey]);
      return result.rows[0] || null;
    } catch (err) {
      console.error('Device.getCurrentShift error:', err);
      return null;
    }
  }

  // ─── GET DEVICE SHIFTS HISTORY ──────────────────────────
  static async getShiftsHistory(deviceKey, limit = 10) {
    try {
      const result = await pool.query(`
        SELECT 
          s.id, s."openedAt", s."closedAt", s."isOpen", 
          s."openCash", s.summary,
          opener.name as "openedByName",
          closer.name as "closedByName"
        FROM shifts s
        LEFT JOIN users opener ON s."openedBy" = opener.id
        LEFT JOIN users closer ON s."closedBy" = closer.id
        WHERE s."deviceKey" = $1
        ORDER BY s."openedAt" DESC
        LIMIT $2
      `, [deviceKey, limit]);
      return result.rows;
    } catch (err) {
      console.error('Device.getShiftsHistory error:', err);
      return [];
    }
  }

  // ─── GET STAFF REPORT FOR SHIFT ─────────────────────────
  static async getShiftStaffReport(shiftId) {
    try {
      const result = await pool.query(`
        SELECT * FROM shift_staff_report 
        WHERE "shiftId" = $1
      `, [shiftId]);
      return result.rows;
    } catch (err) {
      console.error('Device.getShiftStaffReport error:', err);
      return [];
    }
  }

  // ─── CHECK IF DEVICE HAS OPEN SHIFT ─────────────────────
  static async hasOpenShift(deviceKey) {
    try {
      const result = await pool.query(
        `SELECT COUNT(*) as count FROM shifts 
         WHERE "deviceKey" = $1 AND "isOpen" = true`,
        [deviceKey]
      );
      return parseInt(result.rows[0].count) > 0;
    } catch (err) {
      console.error('Device.hasOpenShift error:', err);
      return false;
    }
  }
}