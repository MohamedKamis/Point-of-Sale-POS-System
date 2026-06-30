// models/User.js - الكود المُصحح ✅
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';

const PERMISSIONS = [
  'isSuperAdmin', 'canCreateOrder', 'canEditOrder', 'canPrintOrder',
  'canCreateDineIn', 'canCreateDelivery', 'canCreateKitchen', 'canAddProduct',
  'canEditProduct', 'canCancelOrder', 'canAccessSettings', 'canChangeOrderStatus',
  'canAddUsers', 'openDoor', 'startWorkCash', 'endWorkCash',
  'printedCopyReceipt', 'showReports', 'showCustomers'
];

// ─── helper: يفصل الـ permissions في object منفصل ──────────
function extractPermissions(row) {
  const permissions = {};
  PERMISSIONS.forEach(p => {
    permissions[p] = row[p] ?? false;
  });
  return permissions;
}

// ─── helper: يرجع الـ user بدون code وبـ permissions منفصلة ─
function cleanUser(row) {
  if (!row) return null;
  const { code, ...rest } = row;
  const permissions = extractPermissions(rest);
  // امسح الـ permissions من الـ root
  PERMISSIONS.forEach(p => delete rest[p]);
  return { ...rest, permissions };
}

export default class User {

  static async hashCode(code) {
    return bcrypt.hash(code.toString(), 12);
  }

  static async matchCode(hashedCode, enteredCode) {
    return bcrypt.compare(enteredCode.toString(), hashedCode);
  }

  // ─── CREATE ─────────────────────────────────────────────
  static async create({ name, code, role = 'cashier', phone, permissions = {} }) {
    const hashedCode = await User.hashCode(code);
    const permFields = PERMISSIONS.map(p => `"${p}"`).join(', ');
    const permValues = PERMISSIONS.map(p => permissions[p] ?? false);

    const query = `
      INSERT INTO users (name, code, role, phone, ${permFields})
      VALUES ($1, $2, $3, $4, ${permValues.map((_, i) => `$${i + 5}`).join(', ')})
      RETURNING *
    `;
    const { rows } = await pool.query(query, [name, hashedCode, role, phone || null, ...permValues]);
    return cleanUser(rows[0]);
  }

  // ─── FIND ACTIVE ────────────────────────────────────────
  static async findActive() {
    const { rows } = await pool.query(
      `SELECT * FROM users WHERE "isActive" = true`
    );
    // نرجع الـ rows بدون cleanUser عشان Login محتاج الـ code للـ match
    return rows;
  }

  // ─── FIND ALL (للأدمن) ──────────────────────────────────
  static async findAll() {
    const { rows } = await pool.query(`SELECT * FROM users ORDER BY "createdAt" DESC`);
    return rows.map(cleanUser);
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    const { rows } = await pool.query(
      `SELECT * FROM users WHERE id = $1`, [id]
    );
    return cleanUser(rows[0]);
  }

  // ─── FIND BY ID RAW (للـ middleware) ────────────────────
  static async findByIdRaw(id) {
    const { rows } = await pool.query(
      `SELECT * FROM users WHERE id = $1`, [id]
    );
    return rows[0] || null;
  }

  // ─── UPDATE (مُصحح) ─────────────────────────────────────
  static async update(id, updates) {
    const { code, permissions, ...rest } = updates;
    const setClause = [];
    const values = [id];

    // Regular fields
    Object.entries(rest).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {  // ✅ مُصحح
        setClause.push(`"${key}" = $${values.length + 1}`);
        values.push(value);
      }
    });

    // Code hashing
    if (code && /^\d{8}$/.test(code)) {
      const hashedCode = await User.hashCode(code);
      setClause.push(`"code" = $${values.length + 1}`);
      values.push(hashedCode);
    }

    // Permissions
    if (permissions) {
      PERMISSIONS.forEach(perm => {
        if (permissions[perm] !== undefined) {
          setClause.push(`"${perm}" = $${values.length + 1}`);
          values.push(permissions[perm]);
        }
      });
    }

    if (!setClause.length)
      throw new Error('لا يوجد بيانات للتحديث');

    const query = `
      UPDATE users SET ${setClause.join(', ')} 
      WHERE id = $1 RETURNING *
    `;
    
    const { rows } = await pool.query(query, values);
    return cleanUser(rows[0]);
  }

  // ─── FIND ONE BY ROLE ───────────────────────────────────
  static async findOneByRole(role) {
    const { rows } = await pool.query(
      `SELECT * FROM users WHERE role = $1 LIMIT 1`, [role]
    );
    return rows[0] || null;
  }

  // ─── SEED ADMIN ─────────────────────────────────────────
  static async seedAdmin() {
    try {
      if (await User.findOneByRole('admin')) {
        console.log('👤 Admin موجود');
        return;
      }
      await User.create({
        name: 'مشرف النظام',
        code: '01234567',
        role: 'admin',
        phone: '0000000000',
        permissions: {
          isSuperAdmin: true, canCreateOrder: true, canEditOrder: true,
          canPrintOrder: true, canAddUsers: true, canAccessSettings: true,
          showReports: true, showCustomers: true, canCancelOrder: true,
          canChangeOrderStatus: true, canAddProduct: true, canEditProduct: true,
        },
      });
      console.log('🎉 Admin مُنشأ! كود: 01234567');
    } catch (err) {
      console.error('❌ Seed error:', err.message);
    }
  }
}