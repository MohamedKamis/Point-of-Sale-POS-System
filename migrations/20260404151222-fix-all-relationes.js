import { readFile } from 'fs/promises'; // استخدم نسخة الـ promises لتبسيط الكود
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

var dbm;
var type;
var seed;

export function setup(options, seedLink) {
  dbm = options.dbmigrate;
  type = dbm.dataType;
  seed = seedLink;
}

export async function up(db) {
  // استخدام async/await أسهل بكثير من الـ Promise التقليدي
  const filePath = join(__dirname, 'sqls', '20260404151222-fix-all-relationes-up.sql');
  const data = await readFile(filePath, { encoding: 'utf-8' });
  return db.runSql(data);
}

// export async function down(db) {
//   const filePath = join(__dirname, 'sqls', '20260404151222-fix-all-relationes-down.sql');
//   const data = await readFile(filePath, { encoding: 'utf-8' });
//   return db.runSql(data);
// }

export const _meta = {
  "version": 1
};