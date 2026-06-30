import { pool } from '../db.js';

export default class Rider {

  // ─── CREATE ─────────────────────────────────────────────
  static async create(data) {
    const {
      name,
      phone,
      national_id      = null,
      address          = null,
      plate_number     = null,
      vehicle_type     = null,
      salary_type      = null,
      commission_value = 0,
      nid_image_url    = null,
      license_image_url = null,
      photo_url        = null,
      is_active        = true,
    } = data;

    const result = await pool.query(
      `INSERT INTO riders
         (name, phone, national_id, address, plate_number,
          vehicle_type, salary_type, commission_value,
          nid_image_url, license_image_url, photo_url, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [name, phone, national_id, address, plate_number,
       vehicle_type, salary_type, commission_value,
       nid_image_url, license_image_url, photo_url, is_active]
    );
    return result.rows[0];
  }

  // ─── FIND ALL (مع فلتر) ─────────────────────────────────
  static async findWithFilter({ is_active, search } = {}) {
    const conditions = [];
    const values     = [];
    let   idx        = 1;

    if (is_active !== undefined && is_active !== '') {
      conditions.push(`is_active = $${idx++}`);
      values.push(is_active === 'true' || is_active === true);
    }

    if (search) {
      conditions.push(`(name ILIKE $${idx} OR phone ILIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT * FROM riders ${where} ORDER BY created_at DESC`,
      values
    );
    return result.rows;
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    const result = await pool.query(
      'SELECT * FROM riders WHERE id = $1',
      [id]
    );
    return result.rows[0] || null;
  }

  // ─── جيب الدليفري مرتبين حسب الدور ─────────────────────
  static async findQueue() {
    const { rows } = await pool.query(`
      SELECT
        id, name, phone, photo_url, vehicle_type,
        queue_position, is_active,
        EXISTS (
          SELECT 1 FROM delivery_trips dt
          WHERE dt.rider_id = riders.id AND dt.status = 'active'
        ) AS on_trip
      FROM riders
      WHERE is_active = true
      ORDER BY
        CASE WHEN queue_position IS NULL THEN 1 ELSE 0 END,
        queue_position ASC,
        name ASC
    `);
    return rows;
  }

  // ─── UPDATE ─────────────────────────────────────────────
  static async update(id, data) {
    const fields = [];
    const values = [];
    let   idx    = 1;

    const allowed = [
      'name','phone','national_id','address','plate_number',
      'vehicle_type','salary_type','commission_value',
      'nid_image_url','license_image_url','photo_url','is_active','queue_position',
    ];

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        values.push(data[key]);
      }
    }

    if (!fields.length) throw new Error('لا توجد بيانات للتحديث');

    values.push(id);
    const result = await pool.query(
      `UPDATE riders SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING *`,
      values
    );
    return result.rows[0] || null;
  }

  // ─── DELETE ─────────────────────────────────────────────
  static async delete(id) {
    const result = await pool.query(
      'DELETE FROM riders WHERE id = $1 RETURNING id',
      [id]
    );
    return result.rows[0] || null;
  }

  // ─── TOGGLE ACTIVE ──────────────────────────────────────
  // تفعيل → يدخل آخر الدور | تعطيل → يخرج من الدور
  static async toggleActive(id) {
    const { rows: [current] } = await pool.query(
      `SELECT is_active FROM riders WHERE id = $1`, [id]
    );
    if (!current) throw new Error('الدليفري مش موجود');

    const becomingActive = !current.is_active;

    if (becomingActive) {
      const { rows: [maxRow] } = await pool.query(
        `SELECT COALESCE(MAX(queue_position), 0) AS mx FROM riders WHERE is_active = true`
      );
      const result = await pool.query(
        `UPDATE riders
         SET is_active = true, queue_position = $1, updated_at = NOW()
         WHERE id = $2 RETURNING *`,
        [Number(maxRow.mx) + 1, id]
      );
      return result.rows[0];
    } else {
      const result = await pool.query(
        `UPDATE riders
         SET is_active = false, queue_position = NULL, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [id]
      );
      return result.rows[0];
    }
  }
}