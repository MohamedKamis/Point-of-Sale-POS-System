import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import path from 'path';
import { pool, testConnection, jwtSecret, jwtExpire } from './db.js';  // ← PostgreSQL
import User from './models/User.js';  // ← User class الجديد

import authRoutes from './routes/auth.js';  // ← auth الجديد
import menuRoutes from './routes/menu.js';
import customersRouter from './routes/customers.js';
import ordersRouter from './routes/orders.js';
import categoriesRouter from './routes/categories.js';
import printerRouter from './routes/printers.js';
import DeviceRouter from './routes/Device.js';
import tableRouter from './routes/Table.js';
import drawerRouter from './routes/Drawer.js';
import shiftsRouter from './routes/shifts.js';
import reportsRouter from './routes/reports.js';

import zoneRouter from './routes/zones.js';
import ridersRouter from './routes/riders.js';
import statsRouter from './routes/statistics.js';
import routerTrips from './routes/trips.js';

const app = express();
const PORT = process.env.PORT || 8080;

// ✅ 1. CORS (نفس الإعدادات)
app.use(cors({
  origin: '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ✅ 2. Handle preflight
app.options('*', cors());

// ✅ 3. Body parsing (express.json كفاية)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(bodyParser.json({ limit: '10mb' }));

// ✅ 4. Routes

app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/customers', customersRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/printers', printerRouter);

app.use('/api/devices', DeviceRouter);
app.use('/api/tables', tableRouter);
app.use('/api/drawers', drawerRouter);
app.use('/api/shifts', shiftsRouter);
app.use('/api/reports', reportsRouter);

app.use('/api/zones', zoneRouter);
app.use('/api/riders', ridersRouter);
app.use('/api/statistics', statsRouter);
app.use('/api/trips', routerTrips);

// ✅ 5. Frontend static files
app.use(express.static(path.resolve('./frontend/')));

// ✅ 6. SPA fallback
app.get('*', (req, res) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ success: false, message: 'API endpoint غير موجود' });
  }
  res.sendFile(path.resolve('./frontend/index.html'));
});

// ✅ 7. Global 404
// const path = require('path');



app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: 'المسار غير موجود' });
});

// ✅ PostgreSQL Startup
const startServer = async () => {
  try {
    // 1. اختبار الاتصال
    const isConnected = await testConnection();
    if (!isConnected) {
      throw new Error('فشل الاتصال بقاعدة البيانات');
    }

    // 2. Seed Admin
    await User.seedAdmin();

    // 3. تشغيل السيرفر
    app.listen(PORT, () => {
      console.log('\n🚀==================== Server Started ====================');
      console.log(`🌐 Server: http://localhost:${PORT}`);
      console.log(`🔐 Login: http://localhost:${PORT}/api/auth/login`);
      console.log(`👤 Admin: كود = 01234567`);
      console.log(`📊 Users: http://localhost:${PORT}/api/auth/users`);
      console.log('=========================================================\n');
    });

  } catch (err) {
    console.error('❌ Server Error:', err.message);
    process.exit(1);
  }
};

// ✅ Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 إغلاق السيرفر...');
  await pool.end();
  process.exit(0);
});

// ✅ ابدأ السيرفر
startServer();