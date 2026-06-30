/* Replace with your SQL commands */
SET client_encoding = 'UTF8';

-- 1. التأكد من وجود الدالة أولاً (لأن التريجر يعتمد عليها)
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 2. جدول printers (تمت إضافة UNIQUE لعمود name)
CREATE TABLE IF NOT EXISTS printers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE, -- أضفنا UNIQUE هنا ليقبل ON CONFLICT
  type VARCHAR(20) DEFAULT 'other' 
    CHECK (type IN ('kitchen', 'cashier', 'bar', 'other')),
  "ipAddress" VARCHAR(45) DEFAULT '',
  "isDefault" BOOLEAN DEFAULT false,
  "isActive" BOOLEAN DEFAULT true,
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Trigger
DROP TRIGGER IF EXISTS printers_updated_at ON printers;
CREATE TRIGGER printers_updated_at
  BEFORE UPDATE ON printers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 4. Indexes + Constraint
-- حذف الإندكس لو موجود لضمان إعادة إنشائه صح
DROP INDEX IF EXISTS idx_printers_default;
CREATE UNIQUE INDEX idx_printers_default ON printers("isDefault") WHERE ("isDefault" = true);

DROP INDEX IF EXISTS idx_printers_active;
CREATE INDEX idx_printers_active ON printers("isActive");

-- 5. Seed default printer
-- الآن ستعمل ON CONFLICT لأن name أصبح UNIQUE
INSERT INTO printers (name, type, "ipAddress", "isDefault", "isActive")
VALUES ('طابعة المطبخ الافتراضية', 'kitchen', '192.168.1.100', true, true)
ON CONFLICT (name) DO NOTHING;
