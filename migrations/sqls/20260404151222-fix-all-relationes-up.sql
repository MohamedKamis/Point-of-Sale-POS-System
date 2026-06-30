SET client_encoding = 'UTF8';

-- 1. دالة تحديث التوقيت التلقائي
CREATE OR REPLACE FUNCTION update_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. دالة توليد رقم الأوردر اليومي (سريعة وذكية)
CREATE OR REPLACE FUNCTION generate_daily_order_number()
RETURNS TRIGGER AS $$
DECLARE
    last_num INTEGER;
    today_prefix TEXT;
BEGIN
    today_prefix := to_char(CURRENT_DATE, 'YYYY-MM-DD');
    -- البحث عن أخر رقم لليوم الحالي فقط لتحسين الأداء
    SELECT COALESCE(MAX(CAST(SUBSTRING("orderNumber" FROM 12) AS INTEGER)), 0)
    INTO last_num
    FROM orders 
    WHERE "orderNumber" LIKE today_prefix || '-%';

    NEW."orderNumber" := today_prefix || '-' || LPAD((last_num + 1)::TEXT, 3, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. إضافة القيود (Foreign Keys)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_orders_shift') THEN
        ALTER TABLE orders ADD CONSTRAINT fk_orders_shift FOREIGN KEY ("shiftId") REFERENCES shifts(id) ON DELETE SET NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_orders_drawer') THEN
        ALTER TABLE orders ADD CONSTRAINT fk_orders_drawer FOREIGN KEY ("drawerId") REFERENCES drawers(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 5. التريجرات (Triggers)
DROP TRIGGER IF EXISTS trigger_generate_order_number ON orders;
CREATE TRIGGER trigger_generate_order_number 
BEFORE INSERT ON orders 
FOR EACH ROW EXECUTE FUNCTION generate_daily_order_number();

DROP TRIGGER IF EXISTS orders_updated_at ON orders;
CREATE TRIGGER orders_updated_at 
BEFORE UPDATE ON orders 
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 6. الفهارس لتحسين سرعة البحث
CREATE INDEX IF NOT EXISTS idx_orders_shift_id ON orders("shiftId");
CREATE INDEX IF NOT EXISTS idx_orders_staff_id ON orders("staffId");
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders("createdAt");

SELECT '✅ Fix All Problems Applied Successfully!';

SET client_encoding = 'UTF8';

CREATE TABLE IF NOT EXISTS drawer_transactions (
  id SERIAL PRIMARY KEY,
  "drawerId" INTEGER NOT NULL,
  "shiftId" INTEGER NOT NULL,
  "orderId" INTEGER,
  "orderNumber" VARCHAR(20),
  amount DECIMAL(10,2) NOT NULL,
  "paymentMethod" VARCHAR(20),
  "staffId" INTEGER,
  "staffName" VARCHAR(100),
  type VARCHAR(10) DEFAULT 'in' CHECK (type IN ('in', 'out')),
  note TEXT,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY ("drawerId") REFERENCES drawers(id) ON DELETE CASCADE,
  FOREIGN KEY ("shiftId") REFERENCES shifts(id) ON DELETE CASCADE
);
SET client_encoding = 'UTF8';

-- دالة بسيطة
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers بسيطة
DO $$
BEGIN
  -- shifts
  DROP TRIGGER IF EXISTS shifts_updated_at ON shifts;
  CREATE TRIGGER shifts_updated_at
    BEFORE UPDATE ON shifts FOR EACH ROW EXECUTE FUNCTION update_updated_at();
    
  -- drawers  
  DROP TRIGGER IF EXISTS drawers_updated_at ON drawers;
  CREATE TRIGGER drawers_updated_at
    BEFORE UPDATE ON drawers FOR EACH ROW EXECUTE FUNCTION update_updated_at();
END $$;

-- إنشاء VIEW للورديات المفتوحة حالياً

-- نفذ الـ SQL ده في PostgreSQL
CREATE TABLE IF NOT EXISTS shift_staff_report (
  id SERIAL PRIMARY KEY,
  "shiftId" INTEGER REFERENCES shifts(id) ON DELETE CASCADE,
  "staffId" INTEGER REFERENCES users(id),
  "staffName" VARCHAR(255),
  orders INTEGER DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- إضافة index للأداء
CREATE INDEX idx_shift_staff_shiftid ON shift_staff_report("shiftId");