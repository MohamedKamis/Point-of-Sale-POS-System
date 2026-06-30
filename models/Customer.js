// models/Customer.js - PostgreSQL ✅
import { pool } from '../db.js';

export default class Customer {
  // ─── SEARCH & FILTER ────────────────────────────────────
  static async findWithFilter({ search, blocked } = {}) {
    try {
      let query = `SELECT * FROM customers WHERE 1=1`;
      const values = [];

      if (search) {
        query += ` AND (LOWER(name) LIKE $${values.length + 1} OR LOWER(phone) LIKE $${values.length + 1})`;
        values.push(`%${search.toLowerCase()}%`);
      }

      if (blocked === 'true') {
        query += ` AND "isBlocked" = true`;
      } else if (blocked === 'false') {
        query += ` AND "isBlocked" = false`;
      }

      query += ` ORDER BY "totalOrders" DESC`;

      const result = await pool.query(query, values);
      return result.rows;
    } catch (err) {
      console.error('Customer.findWithFilter error:', err);
      return [];
    }
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(
        `SELECT * FROM customers WHERE id = $1`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Customer.findById error:', err);
      return null;
    }
  }

  // ─── FIND BY PHONE ─────────────────────────────────────
  static async findByPhone(phone) {
    try {
      const result = await pool.query(
        `SELECT * FROM customers WHERE phone = $1`,
        [phone]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Customer.findByPhone error:', err);
      return null;
    }
  }

  // ─── CREATE ─────────────────────────────────────────────
  static async create(data) {
    try {
      const { name, phone, email, addresses = [], notes = '' } = data;

      if (!name || !phone) {
        throw new Error('الاسم والتليفون مطلوبان');
      }

      const exists = await Customer.findByPhone(phone);
      if (exists) {
        throw new Error('التليفون مسجل مسبقاً');
      }

      const addressesJson = JSON.stringify(addresses);
      const result = await pool.query(
        `INSERT INTO customers (name, phone, email, addresses, notes)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [name, phone, email || null, addressesJson, notes]
      );

      return result.rows[0];
    } catch (err) {
      console.error('Customer.create error:', err);
      throw err;
    }
  }

  // ─── UPDATE ─────────────────────────────────────────────
 static async update(id, data) {
    try {
        const values = [id];
        const setClause = [];

        const fields = {
            name: data.name,
            phone: data.phone,
            phone2: data.phone2,         // ← ناقصة
            email: data.email,
            addresses: data.addresses ? JSON.stringify(data.addresses) : undefined,
            notes: data.notes,
            isBlocked: data.isBlocked,
            totalOrders: data.totalOrders,
            totalSpent: data.totalSpent,
        };

        Object.entries(fields).forEach(([key, value]) => {
            if (value !== undefined) {
                setClause.push(`"${key}" = $${values.length + 1}`);
                values.push(value);
            }
        });

        if (!setClause.length) {
            throw new Error('لا يوجد بيانات للتحديث');
        }

        const result = await pool.query(
            `UPDATE customers SET ${setClause.join(', ')}
             WHERE id = $1 RETURNING *`,
            values
        );

        return result.rows[0] || null;
    } catch (err) {
        console.error('Customer.update error:', err);
        throw err;
    }
}

  // ─── TOGGLE BLOCK ───────────────────────────────────────
  static async toggleBlock(id) {
    try {
      const result = await pool.query(
        `UPDATE customers 
         SET "isBlocked" = NOT "isBlocked"
         WHERE id = $1 RETURNING "isBlocked"`,
        [id]
      );
      
      return result.rows[0]?.isblocked || false;
    } catch (err) {
      console.error('Customer.toggleBlock error:', err);
      throw err;
    }
  }

  // ─── DELETE ─────────────────────────────────────────────
  static async delete(id) {
    try {
      const result = await pool.query(
        `DELETE FROM customers WHERE id = $1 RETURNING id`,
        [id]
      );
      return result.rows.length > 0;
    } catch (err) {
      console.error('Customer.delete error:', err);
      throw err;
    }
  }
}