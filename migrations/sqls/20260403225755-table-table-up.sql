SET client_encoding = 'UTF8';

-- إنشاء جدول الجداول
CREATE TABLE IF NOT EXISTS tables (
  id SERIAL PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE,
  name VARCHAR(255),
  capacity INTEGER DEFAULT 4,
  "isOpen" BOOLEAN DEFAULT false,
  "openedAt" TIMESTAMP,
  "closedAt" TIMESTAMP,
  "currentOrderId" INTEGER,
  "isActive" BOOLEAN DEFAULT true,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- الفهارس (Indexes) لتحسين الأداء
CREATE INDEX idx_tables_number ON tables(number);
CREATE INDEX idx_tables_open ON tables("isOpen");
CREATE INDEX idx_tables_active ON tables("isActive");
