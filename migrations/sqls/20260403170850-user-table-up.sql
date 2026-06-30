-- لا تضع BEGIN هنا لأن db-migrate يفتحها تلقائياً
SET client_encoding = 'UTF8';

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(50) NOT NULL DEFAULT 'cashier' 
    CHECK (role IN ('superAdmin','admin','cashier','waiter','kitchen','delivery')),
  phone VARCHAR(20),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  -- Permissions
  "isSuperAdmin"        BOOLEAN DEFAULT false,
  "canCreateOrder"      BOOLEAN DEFAULT false,
  "canEditOrder"        BOOLEAN DEFAULT false,
  "canPrintOrder"       BOOLEAN DEFAULT false,
  "canCreateDineIn"     BOOLEAN DEFAULT false,
  "canCreateDelivery"   BOOLEAN DEFAULT false,
  "canCreateKitchen"    BOOLEAN DEFAULT false,
  "canAddProduct"       BOOLEAN DEFAULT false,
  "canEditProduct"      BOOLEAN DEFAULT false,
  "canCancelOrder"      BOOLEAN DEFAULT false,
  "canAccessSettings"   BOOLEAN DEFAULT false,
  "canChangeOrderStatus" BOOLEAN DEFAULT false,
  "canAddUsers"         BOOLEAN DEFAULT false,
  "openDoor"            BOOLEAN DEFAULT false,
  "startWorkCash"       BOOLEAN DEFAULT false,
  "endWorkCash"         BOOLEAN DEFAULT false,
  "printedCopyReceipt"  BOOLEAN DEFAULT false,
  "showReports"         BOOLEAN DEFAULT false,
  "showCustomers"       BOOLEAN DEFAULT false
);

-- Trigger Function
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- نتحقق من وجود الـ Trigger قبل إنشائه لتجنب الخطأ
DROP TRIGGER IF EXISTS users_updated_at ON users;
CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_code   ON users(code);
CREATE INDEX IF NOT EXISTS idx_users_role   ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_active ON users("isActive");

-- إضافة المستخدم (Seed)
-- استخدمنا التحقق عن طريق الـ code لأنه Unique لضمان عدم التكرار
INSERT INTO users (
  name, code, role, phone, "isActive",
  "isSuperAdmin", "canCreateOrder", "canEditOrder", 
  "canPrintOrder", "canAddUsers", "canAccessSettings",
  "showReports", "showCustomers"
) 
SELECT 
  'مشرف النظام', 
  '$2a$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  'superAdmin', '0000000000', true,
  true, true, true, true, true, true, true, true
WHERE NOT EXISTS (
  SELECT 1 FROM users 
  WHERE code = '$2a$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi'
);

-- لا تضع COMMIT هنا
