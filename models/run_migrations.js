import { pool } from '../db.js';
import fs from 'fs';
import path from 'path';

const migrationsDir = './migrations/sqls';
const runMigration = async (file) => {
  try {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await pool.query(sql);
    console.log(`✅ ${file} completed`);
  } catch (err) {
    console.error(`❌ ${file} failed:`, err.message);
    process.exit(1);
  }
};

const main = async () => {
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  console.log('🚀 Running migrations...');
  for (const file of files) {
    await runMigration(file);
  }
  console.log('🎉 All migrations completed!');
  process.exit(0);
};

main();