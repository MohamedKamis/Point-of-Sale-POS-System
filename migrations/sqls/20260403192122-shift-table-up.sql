SET client_encoding = 'UTF8';

-- جدول shifts
CREATE TABLE IF NOT EXISTS shifts (
  id SERIAL PRIMARY KEY,
  "deviceId" INTEGER NOT NULL,
  "deviceKey" VARCHAR(50) NOT NULL,
  "openedBy" INTEGER NOT NULL,
  "closedBy" INTEGER,
  "openedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "closedAt" TIMESTAMP,
  "isOpen" BOOLEAN DEFAULT true,
  "openCash" DECIMAL(10,2) DEFAULT 0,
  summary JSONB DEFAULT '{"totalOrders":0,"totalRevenue":0,"staffBreakdown":{}}',
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY ("deviceId") REFERENCES devices(id) ON DELETE CASCADE
);

-- 🔥 الـ VIEW اللي ناقص!
CREATE OR REPLACE VIEW current_shifts AS
SELECT 
  s.id as shift_id,
  s."deviceId",
  d.name as device_name,
  d."deviceKey",
  s."openCash",
  s.summary,
  s."isOpen",
  s."openedAt"
FROM shifts s
JOIN devices d ON s."deviceId" = d.id
WHERE s."isOpen" = true;

-- الـ Indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_shifts_open_per_device 
  ON shifts("deviceKey") WHERE "isOpen" = true;

CREATE INDEX IF NOT EXISTS idx_shifts_device_open 
  ON shifts("deviceId") WHERE "isOpen" = true;

-- الـ Trigger للـ updatedAt
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS shifts_updated_at ON shifts;
CREATE TRIGGER shifts_updated_at
  BEFORE UPDATE ON shifts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
