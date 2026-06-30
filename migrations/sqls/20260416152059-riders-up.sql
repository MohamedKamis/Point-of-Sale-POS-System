/* Replace with your SQL commands */
SET client_encoding = 'UTF8';

-- جدول riders
CREATE TABLE IF NOT EXISTS riders (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  national_id VARCHAR(14) UNIQUE,
  address TEXT,
  plate_number VARCHAR(30),
  vehicle_type VARCHAR(20) CHECK (vehicle_type IN ('motorcycle','bicycle','scooter')),
  salary_type VARCHAR(20) CHECK (salary_type IN ('fixed','commission','both')),
  commission_value DECIMAL(10,2) DEFAULT 0,
  nid_image_url TEXT,
  license_image_url TEXT,
  photo_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger function (مشترك)
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger
DROP TRIGGER IF EXISTS riders_updated_at ON riders;
CREATE TRIGGER riders_updated_at
  BEFORE UPDATE ON riders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Indexes
CREATE INDEX idx_riders_phone ON riders(phone);
CREATE INDEX idx_riders_active ON riders(is_active);