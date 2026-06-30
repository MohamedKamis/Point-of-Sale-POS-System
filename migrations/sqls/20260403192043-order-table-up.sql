SET client_encoding = 'UTF8';

-- دالة لتوليد رقم الطلب اليومي
CREATE OR REPLACE FUNCTION generate_daily_order_number()
RETURNS TRIGGER AS $$
DECLARE
    daily_count INTEGER;
    today_date DATE;
    order_number VARCHAR(20);
BEGIN
    today_date := CURRENT_DATE;
    SELECT COUNT(*) INTO daily_count 
    FROM orders 
    WHERE "orderNumber" LIKE today_date || '-%';
    order_number := to_char(today_date, 'YYYY-MM-DD') || '-' || LPAD((daily_count + 1)::TEXT, 3, '0');
    NEW."orderNumber" := order_number;
    NEW."createdAt" := CURRENT_TIMESTAMP;
    NEW."updatedAt" := CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- جدول orders
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  "orderNumber" VARCHAR(20) UNIQUE NOT NULL,
  customer JSONB NOT NULL,
  items JSONB NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('delivery', 'pickup', 'dine-in')),
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed' 
    CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled')),
  "totalAmount" DECIMAL(10,2) NOT NULL,
  "deliveryFee" DECIMAL(10,2) DEFAULT 0,
  notes TEXT DEFAULT '',
  "estimatedTime" INTEGER DEFAULT 30,
  "assignedTo" INTEGER,
  "shiftId" INTEGER,
  "staffId" INTEGER ,
  "drawerId" INTEGER,
  "paymentMethod" VARCHAR(20) DEFAULT 'cash' 
    CHECK ("paymentMethod" IN ('cash', 'card', 'online', 'gift')),
  "isGift" BOOLEAN DEFAULT false,
  discount JSONB DEFAULT '{}',
  "isPaid" BOOLEAN DEFAULT false,
  "paidAt" TIMESTAMP,
  "tableNumber" INTEGER,
  timings JSONB DEFAULT '{}',
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger
CREATE OR REPLACE TRIGGER trigger_generate_order_number
    BEFORE INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION generate_daily_order_number();

-- Indexes عادية (بدون CONCURRENTLY) ✅
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_type ON orders(type);
CREATE INDEX IF NOT EXISTS idx_orders_number ON orders("orderNumber");
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON orders((customer->>'phone'));
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders("createdAt");
CREATE INDEX IF NOT EXISTS idx_orders_drawer ON orders("drawerId");
CREATE INDEX IF NOT EXISTS idx_orders_paid ON orders("isPaid");

ALTER TABLE orders ADD COLUMN IF NOT EXISTS modifications JSONB DEFAULT '[]';

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS trip_id INTEGER REFERENCES delivery_trips(id);

CREATE INDEX IF NOT EXISTS idx_orders_trip ON orders(trip_id);

SELECT '✅ Orders Table Ready with Daily Numbering!';