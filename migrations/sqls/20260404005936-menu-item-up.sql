SET client_encoding = 'UTF8';

-- إنشاء جدول menu_items
CREATE TABLE IF NOT EXISTS menu_items (
  id SERIAL PRIMARY KEY,
  "nameAr" VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT DEFAULT '',
  price DECIMAL(10,2) NOT NULL,
  "corporatePrice" DECIMAL(10,2),
  sku VARCHAR(50),
  category VARCHAR(255) NOT NULL,
  image VARCHAR(500) DEFAULT '',
  "isAvailable" BOOLEAN DEFAULT true,
  "preparationTime" INTEGER DEFAULT 15,
  "scanDirect" BOOLEAN DEFAULT true,
  "printerId" INTEGER, -- الربط في ملف العلاقات
  extras JSONB DEFAULT '[]',
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(sku)
);

-- الفهارس (Indexes)
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category);
CREATE INDEX IF NOT EXISTS idx_menu_items_available ON menu_items("isAvailable");
CREATE INDEX IF NOT EXISTS idx_menu_items_sku ON menu_items(sku);
