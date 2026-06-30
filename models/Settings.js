// models/Settings.js - PostgreSQL ✅
import { pool } from '../db.js';

export default class Settings {
  // ─── GET ALL ────────────────────────────────────────────
  static async getAll() {
    try {
      const result = await pool.query(
        `SELECT * FROM settings ORDER BY "createdAt" DESC`
      );
      const settings = {};
      result.rows.forEach(s => {
        settings[s.key] = JSON.parse(s.value);
      });
      return settings;
    } catch (err) {
      console.error('Settings.getAll error:', err);
      return {};
    }
  }

  // ─── GET ONE ────────────────────────────────────────────
  static async get(key) {
    try {
      const result = await pool.query(
        `SELECT value FROM settings WHERE key = $1`,
        [key]
      );
      return result.rows[0] ? JSON.parse(result.rows[0].value) : null;
    } catch (err) {
      console.error('Settings.get error:', err);
      return null;
    }
  }

  // ─── SET ─────────────────────────────────────────────────
  static async set(key, value) {
    try {
      const jsonValue = JSON.stringify(value);
      const result = await pool.query(
        `INSERT INTO settings (key, value) 
         VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET 
         value = $2, "updatedAt" = CURRENT_TIMESTAMP
         RETURNING *`,
        [key, jsonValue]
      );
      return JSON.parse(result.rows[0].value);
    } catch (err) {
      console.error('Settings.set error:', err);
      throw err;
    }
  }
}