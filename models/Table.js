// models/Table.js - PostgreSQL ✅
import { pool } from '../db.js';

export default class Table {
  // ─── FIND ACTIVE ────────────────────────────────────────
  static async findActive() {
    try {
      const result = await pool.query(
        `SELECT * FROM tables WHERE "isActive" = true ORDER BY number ASC`
      );
      return Table.formatForFrontend(result.rows);
    } catch (err) {
      console.error('Table.findActive error:', err);
      return [];
    }
  }

  // ─── FIND ALL ───────────────────────────────────────────
  static async findAll() {
    try {
      const result = await pool.query(
        `SELECT * FROM tables ORDER BY number ASC`
      );
      return Table.formatForFrontend(result.rows);
    } catch (err) {
      console.error('Table.findAll error:', err);
      return [];
    }
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(
        `SELECT * FROM tables WHERE id = $1`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Table.findById error:', err);
      return null;
    }
  }

  // ─── FIND BY NUMBER ─────────────────────────────────────
  static async findByNumber(number) {
    try {
      const result = await pool.query(
        `SELECT * FROM tables WHERE number = $1`,
        [number]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Table.findByNumber error:', err);
      return null;
    }
  }

  // ─── CREATE ─────────────────────────────────────────────
  static async create(data) {
    try {
      const { number, name, capacity = 4 } = data;
      
      const exists = await Table.findByNumber(number);
      if (exists) {
        throw new Error('رقم الطاولة موجود مسبقاً');
      }

      const result = await pool.query(
        `INSERT INTO tables (number, name, capacity, "isActive")
         VALUES ($1, $2, $3, true) RETURNING *`,
        [parseInt(number), name || null, parseInt(capacity)]
      );

      return Table.formatForFrontend([result.rows[0]])[0];
    } catch (err) {
      console.error('Table.create error:', err);
      throw err;
    }
  }

  // ─── BULK CREATE ────────────────────────────────────────
  static async bulkCreate(count, capacity = 4) {
  try {
    const existing = await pool.query(
      `SELECT number FROM tables ORDER BY number DESC LIMIT 1`
    );
    const startFrom = existing.rows.length ? existing.rows[0].number + 1 : 1;

    const numbers    = [];
    const capacities = [];
    for (let i = 0; i < count; i++) {
      numbers.push(startFrom + i);
      capacities.push(capacity); // ✅ نفس الـ capacity لكل الـ rows
    }

    const result = await pool.query(
      `INSERT INTO tables (number, capacity, "isActive")
       SELECT * FROM unnest($1::int[], $2::int[], $3::bool[])
       RETURNING *`,
      [
        numbers,
        capacities,
        numbers.map(() => true) // ✅ isActive = true للكل
      ]
    );

    return Table.formatForFrontend(result.rows);
  } catch (err) {
    console.error('Table.bulkCreate error:', err);
    throw err;
  }
}
  // ─── UPDATE ─────────────────────────────────────────────
  static async update(id, data) {
    try {
      const updates = {};
      const values = [id];
      const setClause = [];

      if (data.number !== undefined) {
        const exists = await Table.findByNumber(data.number);
        if (exists && exists.id != id) {
          throw new Error('رقم الطاولة موجود مسبقاً');
        }
        setClause.push(`number = $${values.length + 1}`);
        values.push(parseInt(data.number));
      }
      if (data.name !== undefined) {
        setClause.push(`name = $${values.length + 1}`);
        values.push(data.name || null);
      }
      if (data.capacity !== undefined) {
        setClause.push(`capacity = $${values.length + 1}`);
        values.push(parseInt(data.capacity));
      }
      if (data.isActive !== undefined) {
        setClause.push(`"isActive" = $${values.length + 1}`);
        values.push(Boolean(data.isActive));
      }

      if (!setClause.length) {
        throw new Error('لا يوجد بيانات للتحديث');
      }

      const result = await pool.query(
        `UPDATE tables SET ${setClause.join(', ')}
         WHERE id = $1 RETURNING *`,
        values
      );

      return Table.formatForFrontend([result.rows[0]])[0];
    } catch (err) {
      console.error('Table.update error:', err);
      throw err;
    }
  }

  // ─── OPEN ───────────────────────────────────────────────
  static async open(id) {
    try {
      const result = await pool.query(
        `UPDATE tables 
         SET "isOpen" = true, "openedAt" = CURRENT_TIMESTAMP, 
             "closedAt" = null, "currentOrderId" = null
         WHERE id = $1 RETURNING *`,
        [id]
      );
      return Table.formatForFrontend([result.rows[0]])[0];
    } catch (err) {
      console.error('Table.open error:', err);
      throw err;
    }
  }

  // ─── CLOSE ──────────────────────────────────────────────
  static async close(id) {
    try {
      const result = await pool.query(
        `UPDATE tables 
         SET "isOpen" = false, "closedAt" = CURRENT_TIMESTAMP, 
             "currentOrderId" = null
         WHERE id = $1 RETURNING *`,
        [id]
      );
      return Table.formatForFrontend([result.rows[0]])[0];
    } catch (err) {
      console.error('Table.close error:', err);
      throw err;
    }
  }

  // ─── FORMAT FOR FRONTEND ────────────────────────────────
  static formatForFrontend(tables) {
    return tables.map(t => ({
      _id: t.id.toString(),  // Frontend بيستخدم _id
      id: t.id,
      number: t.number,
      name: t.name,
      capacity: t.capacity,
      isOpen: t.isopen,
      openedAt: t.openedat,
      closedAt: t.closedat,
      currentOrderId: t.currentorderid,
      isActive: t.isactive
    }));
  }
}