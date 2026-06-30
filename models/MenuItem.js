// models/MenuItem.js - PostgreSQL ✅
import { pool } from '../db.js';

export default class MenuItem {
  // ─── FIND WITH FILTER ───────────────────────────────────
  static async findWithFilter({ category, available } = {}) {
    try {
      let query = `SELECT * FROM menu_items WHERE 1=1`;
      const values = [];

      if (category) {
        query += ` AND category = $${values.length + 1}`;
        values.push(category);
      }
      if (available === 'true') {
        query += ` AND "isAvailable" = true`;
      }

      query += ` ORDER BY category ASC, "nameAr" ASC`;

      const result = await pool.query(query, values);
      return result.rows;
    } catch (err) {
      console.error('MenuItem.findWithFilter error:', err);
      return [];
    }
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(
        `SELECT * FROM menu_items WHERE id = $1`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('MenuItem.findById error:', err);
      return null;
    }
  }

  // ─── FIND BY SKU ────────────────────────────────────────
  static async findBySku(sku) {
    try {
      const result = await pool.query(
        `SELECT * FROM menu_items WHERE sku = $1`,
        [sku]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('MenuItem.findBySku error:', err);
      return null;
    }
  }

  // ─── CREATE ─────────────────────────────────────────────
  static async create(data) {
    try {
      const item = sanitizeItem(data);
      
      const result = await pool.query(
        `INSERT INTO menu_items (
          "nameAr", name, description, price, "corporatePrice", sku, 
          category, image, "isAvailable", "preparationTime", "scanDirect",
          "printerId", extras
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [
          item.nameAr, item.name, item.description, item.price, item.corporatePrice,
          item.sku || null, item.category, item.image || '', item.isAvailable,
          item.preparationTime, item.scanDirect, item.printerId || null,
          JSON.stringify(item.extras || [])
        ]
      );

      return result.rows[0];
    } catch (err) {
      if (err.code === '23505') {
        throw new Error('الكود (SKU) مستخدم مسبقاً');
      }
      console.error('MenuItem.create error:', err);
      throw err;
    }
  }

  // ─── UPDATE ─────────────────────────────────────────────
  static async update(id, data) {
    try {
      const item = await MenuItem.findById(id);
      if (!item) {
        throw new Error('الصنف غير موجود');
      }

      const updates = sanitizeItem(data);
      const setClause = [];
      const values = [id];

      // Dynamic update
      Object.entries(updates).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          const colName = key === 'nameAr' ? '"nameAr"' : 
                         key === 'corporatePrice' ? '"corporatePrice"' :
                         key === 'isAvailable' ? '"isAvailable"' :
                         key === 'preparationTime' ? '"preparationTime"' :
                         key === 'scanDirect' ? '"scanDirect"' :
                         key === 'printerId' ? '"printerId"' : key;
          
          setClause.push(`${colName} = $${values.length + 1}`);
          values.push(value);
        }
      });

      if (!setClause.length) {
        throw new Error('لا يوجد بيانات للتحديث');
      }

      const result = await pool.query(
        `UPDATE menu_items SET ${setClause.join(', ')}
         WHERE id = $1 RETURNING *`,
        values
      );

      return result.rows[0];
    } catch (err) {
      console.error('MenuItem.update error:', err);
      throw err;
    }
  }

  // ─── UPSERT BY SKU (للـ bulk) ───────────────────────────
  static async upsertBySku(sku, data) {
    try {
      const sanitized = sanitizeItem(data);
      
      // Update or Insert
      const result = await pool.query(
        `INSERT INTO menu_items (
          sku, "nameAr", name, description, price, "corporatePrice",
          category, image, "isAvailable", "preparationTime", "scanDirect",
          "printerId", extras
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (sku) DO UPDATE SET
         "nameAr" = EXCLUDED."nameAr",
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         price = EXCLUDED.price,
         "corporatePrice" = EXCLUDED."corporatePrice",
         category = EXCLUDED.category,
         image = EXCLUDED.image,
         "isAvailable" = EXCLUDED."isAvailable",
         "preparationTime" = EXCLUDED."preparationTime",
         "scanDirect" = EXCLUDED."scanDirect",
         "printerId" = EXCLUDED."printerId",
         extras = EXCLUDED.extras
         RETURNING *`,
        [
          sku, sanitized.nameAr, sanitized.name, sanitized.description, sanitized.price,
          sanitized.corporatePrice, sanitized.category, sanitized.image,
          sanitized.isAvailable, sanitized.preparationTime, sanitized.scanDirect,
          sanitized.printerId || null, JSON.stringify(sanitized.extras || [])
        ]
      );

      return result.rows[0];
    } catch (err) {
      console.error('MenuItem.upsertBySku error:', err);
      throw err;
    }
  }

  // ─── DELETE ─────────────────────────────────────────────
  static async delete(id) {
    try {
      const result = await pool.query(
        `DELETE FROM menu_items WHERE id = $1 RETURNING id`,
        [id]
      );
      return result.rows.length > 0;
    } catch (err) {
      console.error('MenuItem.delete error:', err);
      throw err;
    }
  }
}

// ─── Sanitize Helper ─────────────────────────────────────
function sanitizeItem(data) {
  return {
    nameAr: data.nameAr || '',
    name: data.name || '',
    description: data.description || '',
    price: Number(data.price) || 0,
    corporatePrice: data.corporatePrice !== undefined && data.corporatePrice !== '' 
      ? Number(data.corporatePrice) : null,
    sku: data.sku || null,
    category: data.category || '',
    image: data.image || '',
    isAvailable: data.isAvailable !== undefined ? Boolean(data.isAvailable) : true,
    preparationTime: Number(data.preparationTime) || 15,
    scanDirect: data.scanDirect !== undefined ? Boolean(data.scanDirect) : true,
    printerId: data.printerId || null,
    extras: Array.isArray(data.extras) ? data.extras.filter(e => e.name) : []
  };
}