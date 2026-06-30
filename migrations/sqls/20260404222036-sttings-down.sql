SET client_encoding = 'UTF8';

-- 1. امسح الـ Trigger أولاً
DROP TRIGGER IF EXISTS settings_updated_at ON settings;

-- 2. امسح الـ Function
-- DROP FUNCTION IF EXISTS update_updated_at();

-- 3. امسح الـ Index
DROP INDEX IF EXISTS idx_settings_key;

-- 4. امسح الجدول كله مع البيانات
DROP TABLE IF EXISTS settings CASCADE;

SELECT '✅ Settings Table + All Dependencies Dropped!';