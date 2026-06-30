import dotenv from 'dotenv';
import pkg from 'pg';
dotenv.config();

const {
  Postgres_host: host,
  Postgres_user: user,
  Postgres_password: password,
  Postgres_database: database,
  Postgres_port: port = 5432
} = process.env;

// ✅ إصلاح: استخدم destructuring مباشرة
const { Pool } = pkg;

// Pool config
const pool = new Pool({
  host,
  port: parseInt(port),
  user,
  password,
  database,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Events
pool.on('connect', () => console.log('✅ PostgreSQL متصل'));
pool.on('error', (err) => {
  console.error('❌ خطأ في الاتصال:', err.message);
  process.exit(-1);
});

// Test connection
export const testConnection = async () => {
  try {
    const res = await pool.query('SELECT 1 as alive');
    console.log('🟢 قاعدة البيانات جاهزة');
    return true;
  } catch (error) {
    console.error('🔴 خطأ في الاتصال:', error.message);
    return false;
  }
};

export { pool };
export const jwtSecret = process.env.JWT_SECRET || 'change_this_secret_in_production';
export const jwtExpire = process.env.JWT_EXPIRE || '1d';