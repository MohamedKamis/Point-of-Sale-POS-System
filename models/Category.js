// models/Category.js - PostgreSQL ✅
import { pool } from '../db.js';

export default class Category {
  // ─── FIND ACTIVE ────────────────────────────────────────
  static async findActive() {
    try {
      const result = await pool.query(
        `SELECT * FROM categories WHERE "isActive" = true ORDER BY "sortOrder" ASC`
      );
      return result.rows;
    } catch (err) {
      console.error('Category.findActive error:', err);
      return [];
    }
  }

  // ─── FIND ALL ───────────────────────────────────────────
  static async findAll() {
    try {
      const result = await pool.query(
        `SELECT * FROM categories ORDER BY "sortOrder" ASC`
      );
      return result.rows;
    } catch (err) {
      console.error('Category.findAll error:', err);
      return [];
    }
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(
        `SELECT * FROM categories WHERE id = $1`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Category.findById error:', err);
      return null;
    }
  }

  // ─── CREATE ─────────────────────────────────────────────
  static async create(data) {
    try {
      const { name, icon = '🍽️', sortOrder = 0, isActive = true } = data;
      
      const result = await pool.query(
        `INSERT INTO categories (name, icon, "sortOrder", "isActive")
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [name, icon, sortOrder, isActive]
      );
      
      return result.rows[0];
    } catch (err) {
      if (err.code === '23505') { // Unique violation
        throw new Error('الفئة موجودة مسبقاً');
      }
      console.error('Category.create error:', err);
      throw err;
    }
  }

  // ─── UPDATE ─────────────────────────────────────────────
  static async update(id, data) {
    try {
      const { name, icon, sortOrder, isActive } = data;
      const updates = {};
      const values = [id];
      const setClause = [];

      if (name !== undefined) {
        setClause.push(`name = $${values.length + 1}`);
        values.push(name);
      }
      if (icon !== undefined) {
        setClause.push(`icon = $${values.length + 1}`);
        values.push(icon);
      }
      if (sortOrder !== undefined) {
        setClause.push(`"sortOrder" = $${values.length + 1}`);
        values.push(sortOrder);
      }
      if (isActive !== undefined) {
        setClause.push(`"isActive" = $${values.length + 1}`);
        values.push(isActive);
      }

      if (!setClause.length) {
        throw new Error('لا يوجد بيانات للتحديث');
      }

      const result = await pool.query(
        `UPDATE categories SET ${setClause.join(', ')} 
         WHERE id = $1 RETURNING *`,
        values
      );

      return result.rows[0] || null;
    } catch (err) {
      console.error('Category.update error:', err);
      throw err;
    }
  }

  // ─── SOFT DELETE ────────────────────────────────────────
  static async delete(id) {
    try {
      const result = await pool.query(
        `UPDATE categories SET "isActive" = false WHERE id = $1 RETURNING *`,
        [id]
      );
      return result.rows[0] !== undefined;
    } catch (err) {
      console.error('Category.delete error:', err);
      throw err;
    }
  }
}