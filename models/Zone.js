import { pool } from '../db.js';

export default class Zone {

  // ─── MAP ROW → CAMEL CASE ─────────────────────────────
  static _fmt(row) {
    if (!row) return null;
    return {
      id:          row.id,
      name:        row.name,
      description: row.description,
      price:       parseFloat(row.price),
      nightPrice:  row.night_price   ? parseFloat(row.night_price)  : null,
      minOrder:    row.min_order     ? parseFloat(row.min_order)     : 0,
      maxOrders:   row.max_orders    ?? null,
      eta:         row.eta           ?? null,
      isActive:    row.is_active,
      createdAt:   row.created_at,
      updatedAt:   row.updated_at,
    };
  }

  // ─── GET ALL (with optional filter) ───────────────────
  static async findAll({ isActive } = {}) {
    try {
      let q    = 'SELECT * FROM delivery_zones';
      const params = [];

      if (isActive !== undefined) {
        params.push(isActive);
        q += ` WHERE is_active = $${params.length}`;
      }

      q += ' ORDER BY name ASC';

      const result = await pool.query(q, params);
      return result.rows.map(Zone._fmt);
    } catch (err) {
      console.error('Zone.findAll error:', err);
      throw err;
    }
  }

  // ─── GET BY ID ────────────────────────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(
        'SELECT * FROM delivery_zones WHERE id = $1',
        [id]
      );
      return Zone._fmt(result.rows[0]);
    } catch (err) {
      console.error('Zone.findById error:', err);
      throw err;
    }
  }

  // ─── CREATE ───────────────────────────────────────────
  static async create({ name, description, price, nightPrice, minOrder, maxOrders, eta, isActive = true }) {
    try {
      const result = await pool.query(
        `INSERT INTO delivery_zones
           (name, description, price, night_price, min_order, max_orders, eta, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          name,
          description  ?? null,
          price,
          nightPrice   ?? null,
          minOrder     ?? 0,
          maxOrders    ?? null,
          eta          ?? null,
          isActive,
        ]
      );
      return Zone._fmt(result.rows[0]);
    } catch (err) {
      console.error('Zone.create error:', err);
      throw err;
    }
  }

  // ─── UPDATE ───────────────────────────────────────────
  static async update(id, fields) {
    try {
      // نبني الـ SET clause ديناميكياً — نفس أسلوب الباقي
      const allowed = {
        name:        'name',
        description: 'description',
        price:       'price',
        nightPrice:  'night_price',
        minOrder:    'min_order',
        maxOrders:   'max_orders',
        eta:         'eta',
        isActive:    'is_active',
      };

      const setClauses = [];
      const params     = [];

      for (const [key, col] of Object.entries(allowed)) {
        if (fields[key] !== undefined) {
          params.push(fields[key] ?? null);
          setClauses.push(`${col} = $${params.length}`);
        }
      }

      if (!setClauses.length) throw new Error('No valid fields to update');

      params.push(id);
      const result = await pool.query(
        `UPDATE delivery_zones
            SET ${setClauses.join(', ')}
          WHERE id = $${params.length}
          RETURNING *`,
        params
      );

      if (!result.rows.length) return null;
      return Zone._fmt(result.rows[0]);
    } catch (err) {
      console.error('Zone.update error:', err);
      throw err;
    }
  }

  // ─── TOGGLE ACTIVE ────────────────────────────────────
  static async toggleActive(id) {
    try {
      const result = await pool.query(
        `UPDATE delivery_zones
            SET is_active = NOT is_active
          WHERE id = $1
          RETURNING *`,
        [id]
      );
      if (!result.rows.length) return null;
      return Zone._fmt(result.rows[0]);
    } catch (err) {
      console.error('Zone.toggleActive error:', err);
      throw err;
    }
  }

  // ─── DELETE ───────────────────────────────────────────
  static async delete(id) {
    try {
      const result = await pool.query(
        'DELETE FROM delivery_zones WHERE id = $1 RETURNING id',
        [id]
      );
      return result.rows.length > 0;
    } catch (err) {
      console.error('Zone.delete error:', err);
      throw err;
    }
  }

  // ─── STATS (للـ dashboard) ────────────────────────────
  static async getStats() {
    try {
      const result = await pool.query(`
        SELECT
          COUNT(*)                             AS total,
          COUNT(*) FILTER (WHERE is_active)    AS active,
          COUNT(*) FILTER (WHERE NOT is_active) AS inactive,
          MIN(price)                           AS min_price,
          MAX(price)                           AS max_price,
          ROUND(AVG(price), 2)                 AS avg_price
        FROM delivery_zones
      `);
      const r = result.rows[0];
      return {
        total:    parseInt(r.total),
        active:   parseInt(r.active),
        inactive: parseInt(r.inactive),
        minPrice: parseFloat(r.min_price) || 0,
        maxPrice: parseFloat(r.max_price) || 0,
        avgPrice: parseFloat(r.avg_price) || 0,
      };
    } catch (err) {
      console.error('Zone.getStats error:', err);
      throw err;
    }
  }
}
