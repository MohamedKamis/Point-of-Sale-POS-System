SET client_encoding = 'UTF8';

-- 1. تحديث وقت التعديل تلقائياً
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. توليد رقم أوردر يومي (1-2024-05-10)
CREATE OR REPLACE FUNCTION generate_daily_order_number()
RETURNS TRIGGER AS $$
DECLARE
    last_num INTEGER;
    today_prefix TEXT;
BEGIN
    today_prefix := to_char(CURRENT_DATE, 'YYYY-MM-DD');
    SELECT COALESCE(MAX(CAST(SUBSTRING("orderNumber" FROM 12) AS INTEGER)), 0)
    INTO last_num
    FROM orders 
    WHERE "orderNumber" LIKE today_prefix || '-%';
    NEW."orderNumber" := today_prefix || '-' || LPAD((last_num + 1)::TEXT, 3, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. تحديث ملخص مبيعات الموظفين (للبريك والورديات)
CREATE OR REPLACE FUNCTION update_shift_summary_logic()
RETURNS TRIGGER AS $$
BEGIN
  -- هنا ممكن تحط الكود اللي بيحدث الـ JSONB في جدول الـ shifts
  -- بناءً على الـ staffId اللي عمل المعاملة
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
