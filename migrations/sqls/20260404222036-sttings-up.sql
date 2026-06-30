/* Replace with your SQL commands */
SET client_encoding = 'UTF8';

-- احذف الـ table القديمة لو موجودة
-- DROP TABLE IF EXISTS settings CASCADE;

-- إنشاء الـ table صح
CREATE TABLE settings (
  id SERIAL PRIMARY KEY,
  key VARCHAR(100) UNIQUE NOT NULL,
  value JSONB NOT NULL,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- Default values
INSERT INTO settings (key, value) VALUES 
('drawer', '{"openCash":500,"printerIP":"192.168.1.100","command":"ESC p 0 25 250","autoOpen":true,"maxLimit":5000}'),
('delivery', '{"fee":5,"min":20,"prepTime":45,"areas":"وسط البلد - 5 جنيه\\nالزيتون - 10 جنيه","autoMessages":true,"max":500}'),
-- السطر الجديد الخاص بالورديات والبريك
('shifts', '{"maxHours": 12, "allowOverlapping": false, "requireManagerApproval": true, "allowStaffSwap": true}')

ON CONFLICT (key) DO UPDATE SET 
  value = EXCLUDED.value, "updatedAt" = CURRENT_TIMESTAMP;

-- Trigger function (لو مش موجود)
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger
DROP TRIGGER IF EXISTS settings_updated_at ON settings;
CREATE TRIGGER settings_updated_at
  BEFORE UPDATE ON settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Indexes
CREATE INDEX idx_settings_key ON settings(key);

-- Default values
INSERT INTO settings (key, value) VALUES 
('drawer', '{"openCash":500,"printerIP":"192.168.1.100","command":"ESC p 0 25 250","autoOpen":true,"maxLimit":5000}'),
('delivery', '{"fee":5,"min":20,"prepTime":45,"areas":"وسط البلد - 5 جنيه\\nالزيتون - 10 جنيه","autoMessages":true,"max":500}')
ON CONFLICT (key) DO UPDATE SET 
  value = EXCLUDED.value, "updatedAt" = CURRENT_TIMESTAMP;

