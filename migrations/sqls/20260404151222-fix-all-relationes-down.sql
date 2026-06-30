/* Replace with your SQL commands */
SET client_encoding = 'UTF8';

-- 1. امسح الـ Triggers أولاً
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders;
DROP TRIGGER IF EXISTS orders_updated_at ON orders;

-- 2. امسح الـ Functions
DROP FUNCTION IF EXISTS generate_daily_order_number();
DROP FUNCTION IF EXISTS update_updated_at();
DROP FUNCTION IF EXISTS refresh_drawer_summary(INTEGER);

-- 3. امسح الـ Foreign Keys
ALTER TABLE orders DROP CONSTRAINT IF EXISTS fk_orders_user;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS fk_orders_shift;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS fk_orders_drawer;

-- 4. امسح الـ Indexes
DROP INDEX IF EXISTS idx_orders_status;
DROP INDEX IF EXISTS idx_orders_type;
DROP INDEX IF EXISTS idx_orders_number;
DROP INDEX IF EXISTS idx_orders_customer_phone;
DROP INDEX IF EXISTS idx_orders_created;
DROP INDEX IF EXISTS idx_orders_drawer;
DROP INDEX IF EXISTS idx_orders_paid;

-- 5. امسح الجدول كله (مع CASCADE لكل الـ relations)
DROP TABLE IF EXISTS orders CASCADE;

SELECT '✅ Orders Table + All Dependencies Dropped!';