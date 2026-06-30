/* Replace with your SQL commands */
-- إضافة جدول categories
SET client_encoding = 'UTF8';

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  icon VARCHAR(10) DEFAULT '🍽️',
  "sortOrder" INTEGER DEFAULT 0,
  "isActive" BOOLEAN DEFAULT true,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger للـ updatedAt
DROP TRIGGER IF EXISTS categories_updated_at ON categories;
CREATE TRIGGER categories_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Index
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories("isActive");
CREATE INDEX IF NOT EXISTS idx_categories_sort ON categories("sortOrder");

-- Seed data
INSERT INTO categories (name, icon, "sortOrder") VALUES
('الوجبات الرئيسية', '🍽️', 1),
('المقبلات', '🥗', 2),
('المشروبات', '🥤', 3)
ON CONFLICT (name) DO NOTHING;