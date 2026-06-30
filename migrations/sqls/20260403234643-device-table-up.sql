SET client_encoding = 'UTF8';

CREATE TABLE IF NOT EXISTS devices (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  "deviceKey" VARCHAR(50) UNIQUE NOT NULL,
  location VARCHAR(100),
  "isActive" BOOLEAN DEFAULT true,
  "lastSeenAt" TIMESTAMP,
  "lastUsedBy" INTEGER,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_devices_key ON devices("deviceKey");