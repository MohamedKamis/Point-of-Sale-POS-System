// models/Printer.js - PostgreSQL ✅
import { pool } from '../db.js';

export default class Printer {
  // ─── FIND ACTIVE ────────────────────────────────────────
  static async findActive() {
    try {
      const result = await pool.query(
        `SELECT * FROM printers WHERE "isActive" = true ORDER BY "createdAt" ASC`
      );
      return result.rows;
    } catch (err) {
      console.error('Printer.findActive error:', err);
      return [];
    }
  }

  // ─── FIND ALL ───────────────────────────────────────────
  static async findAll() {
    try {
      const result = await pool.query(
        `SELECT * FROM printers ORDER BY "createdAt" ASC`
      );
      return result.rows;
    } catch (err) {
      console.error('Printer.findAll error:', err);
      return [];
    }
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(
        `SELECT * FROM printers WHERE id = $1`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Printer.findById error:', err);
      return null;
    }
  }

  // ─── CREATE ─────────────────────────────────────────────
  static async create(data) {
    try {
      const { name, type = 'other', ipAddress = '', isDefault = false, isActive = true } = data;

      // لو isDefault = true، شيل الـ default من الباقيين
      if (isDefault) {
        await pool.query(`UPDATE printers SET "isDefault" = false WHERE "isDefault" = true`);
      }

      const result = await pool.query(
        `INSERT INTO printers (name, type, "ipAddress", "isDefault", "isActive")
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [name, type, ipAddress, isDefault, isActive]
      );

      return result.rows[0];
    } catch (err) {
      console.error('Printer.create error:', err);
      throw err;
    }
  }

  // ─── UPDATE ─────────────────────────────────────────────
  static async update(id, data) {
    try {
      const printer = await Printer.findById(id);
      if (!printer) {
        throw new Error('الطابعة غير موجودة');
      }

      const { name, type, ipAddress, isDefault, isActive } = data;

      // لو isDefault = true، شيل من الباقيين
      if (isDefault === true) {
        await pool.query(
          `UPDATE printers SET "isDefault" = false WHERE id != $1`,
          [id]
        );
      }

      const updates = {};
      const values = [id];
      const setClause = [];

      if (name !== undefined) {
        setClause.push(`name = $${values.length + 1}`);
        values.push(name);
      }
      if (type !== undefined) {
        setClause.push(`type = $${values.length + 1}`);
        values.push(type);
      }
      if (ipAddress !== undefined) {
        setClause.push(`"ipAddress" = $${values.length + 1}`);
        values.push(ipAddress);
      }
      if (isDefault !== undefined) {
        setClause.push(`"isDefault" = $${values.length + 1}`);
        values.push(isDefault);
      }
      if (isActive !== undefined) {
        setClause.push(`"isActive" = $${values.length + 1}`);
        values.push(isActive);
      }

      if (!setClause.length) {
        throw new Error('لا يوجد بيانات للتحديث');
      }

      const result = await pool.query(
        `UPDATE printers SET ${setClause.join(', ')}
         WHERE id = $1 RETURNING *`,
        values
      );

      return result.rows[0];
    } catch (err) {
      console.error('Printer.update error:', err);
      throw err;
    }
  }

  // ─── SOFT DELETE ────────────────────────────────────────
  static async delete(id) {
    try {
      const result = await pool.query(
        `UPDATE printers SET "isActive" = false WHERE id = $1 RETURNING *`,
        [id]
      );
      return result.rows[0] !== undefined;
    } catch (err) {
      console.error('Printer.delete error:', err);
      throw err;
    }
  }

  // ─── SET DEFAULT ────────────────────────────────────────
  static async setDefault(id) {
    try {
      // Reset all defaults
      await pool.query(`UPDATE printers SET "isDefault" = false`);
      
      // Set new default
      const result = await pool.query(
        `UPDATE printers SET "isDefault" = true WHERE id = $1 RETURNING *`,
        [id]
      );
      
      return result.rows[0];
    } catch (err) {
      console.error('Printer.setDefault error:', err);
      throw err;
    }
  }
}