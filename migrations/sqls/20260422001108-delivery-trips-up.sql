SET client_encoding = 'UTF8';

-- ═══════════════════════════════════════════════════
-- 1. delivery_trips
--    رحلة واحدة = دليفري واحد + مجموعة أوردرات
-- ═══════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS delivery_trips (
  id            SERIAL PRIMARY KEY,

  -- ربط بجدول riders الموجود
  rider_id      INTEGER NOT NULL REFERENCES riders(id) ON DELETE RESTRICT,

  -- وقت بدء الرحلة (لما الكاشير يضغط "تحميل")
  loaded_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  -- وقت رجوع الدليفري للمطعم
  returned_at   TIMESTAMP,

  -- نوع الرجوع: waiting = بيستنى رحلة جديدة | done = انتهى يومه
  return_type   VARCHAR(10) CHECK (return_type IN ('waiting', 'done')),

  -- حالة الرحلة
  status        VARCHAR(20) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'done')),

  -- الكاشير اللي حمّل الرحلة (من orders.staffId كمرجع)
  loaded_by     INTEGER,

  -- ملاحظات
  notes         TEXT DEFAULT '',

  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS delivery_trips_updated_at ON delivery_trips;
CREATE TRIGGER delivery_trips_updated_at
  BEFORE UPDATE ON delivery_trips
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS idx_trips_rider    ON delivery_trips(rider_id);
CREATE INDEX IF NOT EXISTS idx_trips_status   ON delivery_trips(status);
CREATE INDEX IF NOT EXISTS idx_trips_loaded   ON delivery_trips(loaded_at);
CREATE INDEX IF NOT EXISTS idx_trips_date     ON delivery_trips(DATE(loaded_at));


-- ═══════════════════════════════════════════════════
-- 2. delivery_trip_orders
--    ربط الأوردرات بالرحلة + تتبع كل الأوقات
-- ═══════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS delivery_trip_orders (
  id              SERIAL PRIMARY KEY,

  trip_id         INTEGER NOT NULL REFERENCES delivery_trips(id) ON DELETE RESTRICT,

  -- ربط بجدول orders الموجود
  order_id        INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,

  -- ── أوقات التتبع ──────────────────────────────
  -- وقت تحميل الأوردر على الدليفري
  loaded_at       TIMESTAMP,

  -- وقت تسليم الأوردر للعميل
  delivered_at    TIMESTAMP,

  -- وقت دفع العميل للدليفري
  customer_paid_at TIMESTAMP,

  -- وقت دفع الدليفري للكاشير (في التسوية)
  settled_at      TIMESTAMP,

  -- حالة الأوردر داخل الرحلة
  -- on_trip      = محمّل مع الدليفري
  -- delivered    = وصّل للعميل
  -- collected    = العميل دفع للدليفري
  -- cashier_return = رجع للكاشير مش محصول
  -- settled      = الدليفري دفع للكاشير
  trip_status     VARCHAR(20) NOT NULL DEFAULT 'on_trip'
                  CHECK (trip_status IN (
                    'on_trip',
                    'delivered',
                    'collected',
                    'cashier_return',
                    'settled'
                  )),

  -- ملاحظة لو في مشكلة في التسليم
  notes           TEXT DEFAULT '',

  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  -- أوردر واحد ما يكونش في رحلتين نشطين في نفس الوقت
  UNIQUE (order_id, trip_id)
);

DROP TRIGGER IF EXISTS trip_orders_updated_at ON delivery_trip_orders;
CREATE TRIGGER trip_orders_updated_at
  BEFORE UPDATE ON delivery_trip_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS idx_trip_orders_trip    ON delivery_trip_orders(trip_id);
CREATE INDEX IF NOT EXISTS idx_trip_orders_order   ON delivery_trip_orders(order_id);
CREATE INDEX IF NOT EXISTS idx_trip_orders_status  ON delivery_trip_orders(trip_status);
CREATE INDEX IF NOT EXISTS idx_trip_orders_settled ON delivery_trip_orders(settled_at);


-- ═══════════════════════════════════════════════════
-- 3. delivery_settlements
--    تسوية واحدة = كاشير بيحاسب دليفري واحد آخر اليوم
-- ═══════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS delivery_settlements (
  id              SERIAL PRIMARY KEY,

  rider_id        INTEGER NOT NULL REFERENCES riders(id) ON DELETE RESTRICT,

  -- الكاشير اللي عمل التسوية
  cashier_id      INTEGER,

  -- تاريخ التسوية
  settlement_date DATE NOT NULL DEFAULT CURRENT_DATE,

  -- الإجمالي اللي المفروض يدفعه
  total_collected DECIMAL(10,2) NOT NULL DEFAULT 0,

  -- اللي دفعه فعلاً
  total_paid      DECIMAL(10,2) NOT NULL DEFAULT 0,

  -- الفرق (لو في خلاف)
  difference      DECIMAL(10,2) GENERATED ALWAYS AS (total_paid - total_collected) STORED,

  -- حالة التسوية
  status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'partial', 'completed')),

  -- وقت إتمام التسوية
  completed_at    TIMESTAMP,

  notes           TEXT DEFAULT '',

  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS settlements_updated_at ON delivery_settlements;
CREATE TRIGGER settlements_updated_at
  BEFORE UPDATE ON delivery_settlements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS idx_settlements_rider  ON delivery_settlements(rider_id);
CREATE INDEX IF NOT EXISTS idx_settlements_date   ON delivery_settlements(settlement_date);
CREATE INDEX IF NOT EXISTS idx_settlements_status ON delivery_settlements(status);


-- ═══════════════════════════════════════════════════
-- 4. تعديل على جدول orders الموجود
--    إضافة عمود trip_id عشان نعرف الأوردر ده على
--    أنهي رحلة بسرعة من غير JOIN
-- ═══════════════════════════════════════════════════
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS trip_id INTEGER REFERENCES delivery_trips(id);

CREATE INDEX IF NOT EXISTS idx_orders_trip ON orders(trip_id);


-- ═══════════════════════════════════════════════════
-- 5. VIEW مفيدة: ملخص كل رحلة
-- ═══════════════════════════════════════════════════
CREATE OR REPLACE VIEW v_trip_summary AS
SELECT
  t.id                                          AS trip_id,
  t.status                                      AS trip_status,
  t.loaded_at,
  t.returned_at,
  t.return_type,

  r.id                                          AS rider_id,
  r.name                                        AS rider_name,
  r.phone                                       AS rider_phone,

  COUNT(dto.id)                                 AS total_orders,
  COUNT(dto.delivered_at)                       AS delivered_count,
  COUNT(dto.customer_paid_at)                   AS collected_count,
  COUNT(CASE WHEN dto.trip_status = 'cashier_return' THEN 1 END) AS cashier_return_count,
  COUNT(dto.settled_at)                         AS settled_count,

  COALESCE(SUM(o."totalAmount"), 0)             AS total_amount,
  COALESCE(SUM(CASE WHEN dto.customer_paid_at IS NOT NULL THEN o."totalAmount" ELSE 0 END), 0) AS collected_amount,
  COALESCE(SUM(CASE WHEN dto.settled_at IS NOT NULL THEN o."totalAmount" ELSE 0 END), 0)       AS settled_amount

FROM delivery_trips t
JOIN riders r         ON r.id = t.rider_id
LEFT JOIN delivery_trip_orders dto ON dto.trip_id = t.id
LEFT JOIN orders o    ON o.id = dto.order_id
GROUP BY t.id, t.status, t.loaded_at, t.returned_at, t.return_type,
         r.id, r.name, r.phone;


-- ═══════════════════════════════════════════════════
-- 6. VIEW مفيدة: كشف حساب الدليفري اليومي
-- ═══════════════════════════════════════════════════
CREATE OR REPLACE VIEW v_rider_daily_account AS
SELECT
  DATE(t.loaded_at)                             AS work_date,
  r.id                                          AS rider_id,
  r.name                                        AS rider_name,

  COUNT(DISTINCT t.id)                          AS trips_count,
  COUNT(dto.id)                                 AS total_orders,
  COUNT(dto.delivered_at)                       AS delivered_orders,
  COUNT(dto.customer_paid_at)                   AS collected_orders,
  COUNT(CASE WHEN dto.trip_status = 'cashier_return' THEN 1 END) AS returned_to_cashier,

  COALESCE(SUM(o."totalAmount"), 0)             AS total_amount,
  COALESCE(SUM(CASE WHEN dto.customer_paid_at IS NOT NULL THEN o."totalAmount" ELSE 0 END), 0) AS collected_amount,
  COALESCE(SUM(CASE WHEN dto.settled_at IS NOT NULL THEN o."totalAmount" ELSE 0 END), 0)       AS settled_amount,
  COALESCE(
    SUM(CASE WHEN dto.customer_paid_at IS NOT NULL THEN o."totalAmount" ELSE 0 END) -
    SUM(CASE WHEN dto.settled_at IS NOT NULL THEN o."totalAmount" ELSE 0 END),
  0)                                            AS remaining_to_settle

FROM delivery_trips t
JOIN riders r         ON r.id = t.rider_id
LEFT JOIN delivery_trip_orders dto ON dto.trip_id = t.id
LEFT JOIN orders o    ON o.id = dto.order_id
GROUP BY DATE(t.loaded_at), r.id, r.name
ORDER BY work_date DESC, r.name;


SELECT '✅ Delivery Trips Schema Ready!';
-- عدّل الـ function عشان تتعامل مع الجدولين
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME IN ('delivery_trips', 'delivery_trip_orders', 'delivery_settlements') THEN
    NEW.updated_at = NOW();
  ELSE
    NEW."updatedAt" = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════════════════
-- Migration: إضافة queue_position لجدول riders
-- ═══════════════════════════════════════════════════

-- أضف العمود لو مش موجود
ALTER TABLE riders
  ADD COLUMN IF NOT EXISTS queue_position INTEGER DEFAULT NULL;

-- index عشان الترتيب يكون سريع
CREATE INDEX IF NOT EXISTS idx_riders_queue ON riders(queue_position) WHERE queue_position IS NOT NULL;

-- دالة مساعدة: إعادة ترتيب الدور بعد أي تعديل (تُستدعى من الباك اند لو احتجت)
-- بتأخذ كل الـ riders اللي عندهم queue_position وتعيد ترقيمهم من 1
CREATE OR REPLACE FUNCTION reorder_rider_queue()
RETURNS VOID AS $$
BEGIN
  WITH ranked AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY queue_position ASC) AS new_pos
    FROM riders
    WHERE queue_position IS NOT NULL AND is_active = true
  )
  UPDATE riders r
  SET queue_position = ranked.new_pos
  FROM ranked
  WHERE r.id = ranked.id;
END;
$$ LANGUAGE plpgsql;

SELECT '✅ Queue migration done!';
CREATE OR REPLACE FUNCTION update_updated_at_snake()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS riders_updated_at ON riders;
CREATE TRIGGER riders_updated_at
  BEFORE UPDATE ON riders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_snake();
DROP TRIGGER IF EXISTS delivery_trips_updated_at ON delivery_trips;
CREATE TRIGGER delivery_trips_updated_at
  BEFORE UPDATE ON delivery_trips
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_snake();

DROP TRIGGER IF EXISTS trip_orders_updated_at ON delivery_trip_orders;
CREATE TRIGGER trip_orders_updated_at
  BEFORE UPDATE ON delivery_trip_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_snake();

DROP TRIGGER IF EXISTS settlements_updated_at ON delivery_settlements;
CREATE TRIGGER settlements_updated_at
  BEFORE UPDATE ON delivery_settlements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_snake();