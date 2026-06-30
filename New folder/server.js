import express from 'express';
import { Pool } from 'pg';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// PostgreSQL Pool
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
});

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.static(path.resolve('./') + '/front-end/'));

app.get('/', async (req, res) => {
  res.sendFile(path.resolve('./')+'/frontend/index.html');
});

// JWT Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ message: 'Access token required' });
  
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
};

// ===== 1. AUTH ENDPOINTS =====
app.post('/api/auth/login', async (req, res) => {
  try {
    const { code } = req.body;
    
    if (!/^\d{8}$/.test(code)) {
      return res.status(400).json({ message: 'كود غير صحيح (8 أرقام)' });
    }
    
    const result = await pool.query(
      'SELECT * FROM users WHERE code = $1 AND is_active = true',
      [code]
    );
    
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ message: 'كود الدخول غير صحيح' });
    }
    
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'خطأ في تسجيل الدخول' });
  }
});

app.post('/api/auth/register', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'غير مصرح لك' });
  }
  
  try {
    const { name, code, role, phone } = req.body;
    
    if (!/^\d{8}$/.test(code)) {
      return res.status(400).json({ message: 'الكود 8 أرقام فقط' });
    }
    
    const result = await pool.query(
      'INSERT INTO users (name, code, role, phone, is_active) VALUES ($1, $2, $3, $4, true) RETURNING *',
      [name, code, role, phone]
    );
    
    res.json({ message: 'تم إنشاء المستخدم بنجاح', user: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ message: 'هذا الكود مستخدم بالفعل' });
    }
    console.error('Register error:', error);
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/auth/users', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'غير مصرح لك' });
  }
  
  try {
    const result = await pool.query(
      'SELECT id, name, phone, role, is_active, created_at FROM users ORDER BY created_at DESC'
    );
    res.json({ users: result.rows });
  } catch (error) {
    console.error('Users error:', error);
    res.status(500).json({ message: error.message });
  }
});

app.put('/api/auth/users/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'غير مصرح لك' });
  }
  
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    
    const result = await pool.query(
      'UPDATE users SET is_active = $1 WHERE id = $2 RETURNING *',
      [isActive, id]
    );
    
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'المستخدم غير موجود' });
    }
    
    res.json({ message: 'تم التحديث' });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ message: error.message });
  }
});

// ===== 2. MENU ENDPOINTS =====
app.get('/api/menu', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM menu_items ORDER BY name_ar ASC'
    );
    res.json({ items: result.rows });
  } catch (error) {
    console.error('Menu get error:', error);
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/menu', authenticateToken, async (req, res) => {
  try {
    const { nameAr, name, category, price, description, preparationTime } = req.body;
    
    const result = await pool.query(
      `INSERT INTO menu_items (name_ar, name_en, category, price, description, preparation_time, is_available)
       VALUES ($1, $2, $3, $4, $5, $6, true) RETURNING *`,
      [nameAr, name, category, price, description, preparationTime || 15]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Menu post error:', error);
    res.status(400).json({ message: error.message });
  }
});

app.put('/api/menu/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { isAvailable, ...updates } = req.body;
    
    const fields = Object.keys(updates).map((key, index) => `${key} = $${index + 1}`).join(', ');
    const values = Object.values(updates);
    
    if (isAvailable !== undefined) {
      values.push(isAvailable);
      fields += fields ? `, is_available = $${values.length}` : `is_available = $${values.length}`;
    }
    
    values.push(parseInt(id));
    
    const result = await pool.query(
      `UPDATE menu_items SET ${fields} WHERE id = $${values.length} RETURNING *`,
      values
    );
    
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'الصنف غير موجود' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Menu put error:', error);
    res.status(400).json({ message: error.message });
  }
});

app.delete('/api/menu/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query('DELETE FROM menu_items WHERE id = $1 RETURNING *', [id]);
    
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'الصنف غير موجود' });
    }
    
    res.json({ message: 'تم الحذف' });
  } catch (error) {
    console.error('Menu delete error:', error);
    res.status(400).json({ message: error.message });
  }
});

// ===== 3. ORDERS ENDPOINTS =====
app.get('/api/orders', authenticateToken, async (req, res) => {
  try {
    let query = `
      SELECT 
        o.id, o.customer_id, o.type, o.total_amount, o.delivery_fee, 
        o.status, o.notes, o.created_at,
        c.name as customer_name, c.phone as customer_phone, c.address as customer_address,
        json_agg(json_build_object(
          'nameAr', COALESCE(oi.name_ar, mi.name_ar),
          'price', oi.price,
          'quantity', oi.quantity
        )) FILTER (WHERE oi.id IS NOT NULL) as items
      FROM orders o
      LEFT JOIN customers c ON o.customer_id = c.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN menu_items mi ON oi.menu_item_id = mi.id
    `;
    
    const params = [];
    const conditions = [];
    
    if (req.query.status) {
      conditions.push('o.status = $' + (params.length + 1));
      params.push(req.query.status);
    }
    if (req.query.type) {
      conditions.push('o.type = $' + (params.length + 1));
      params.push(req.query.type);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' GROUP BY o.id, c.id, c.name, c.phone, c.address ORDER BY o.created_at DESC';
    
    const result = await pool.query(query, params);
    
    const orders = result.rows.map((order, index) => ({
      _id: order.id,
      id: order.id,
      customer: {
        name: order.customer_name,
        phone: order.customer_phone,
        address: order.customer_address
      },
      type: order.type,
      totalAmount: parseFloat(order.total_amount),
      status: order.status,
      createdAt: order.created_at,
      orderNumber: 1000 + index + 1,
      items: order.items || []
    }));
    
    res.json({ orders });
  } catch (error) {
    console.error('Orders get error:', error);
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/orders', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const orderData = req.body;
    const { name, phone, address } = orderData.customer;
    
    // العميل
    let customerResult = await client.query(
      'SELECT id FROM customers WHERE phone = $1 FOR UPDATE',
      [phone]
    );
    
    let customerId;
    if (customerResult.rows.length === 0) {
      const newCustomer = await client.query(
        'INSERT INTO customers (name, phone, address, is_blocked) VALUES ($1, $2, $3, false) RETURNING id',
        [name, phone, address]
      );
      customerId = newCustomer.rows[0].id;
    } else {
      customerId = customerResult.rows[0].id;
    }
    
    // الطلب
    const orderResult = await client.query(
      `INSERT INTO orders (customer_id, type, total_amount, delivery_fee, notes, status)
       VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING id, created_at`,
      [customerId, orderData.type, orderData.totalAmount, orderData.deliveryFee || 0, orderData.notes]
    );
    
    const orderId = orderResult.rows[0].id;
    
    // تفاصيل الطلب
    for (const item of orderData.items) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, name_ar, price, quantity)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, item.menuItem, item.name, item.price, item.quantity]
      );
    }
    
    await client.query('COMMIT');
    res.status(201).json({ message: 'تم إنشاء الطلب بنجاح', orderId });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Orders post error:', error);
    res.status(400).json({ message: error.message });
  } finally {
    client.release();
  }
});

app.put('/api/orders/:id/status', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const result = await pool.query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'الطلب غير موجود' });
    }
    
    res.json({ message: 'تم تحديث الحالة' });
  } catch (error) {
    console.error('Orders status error:', error);
    res.status(400).json({ message: error.message });
  }
});

// ===== 4. CUSTOMERS =====
app.get('/api/customers', authenticateToken, async (req, res) => {
  try {
    const { search } = req.query;
    let query = `
      SELECT 
        c.*,
        COALESCE(COUNT(o.id), 0) as total_orders,
        COALESCE(SUM(o.total_amount), 0) as total_spent
      FROM customers c
      LEFT JOIN orders o ON c.id = o.customer_id
    `;
    
    const params = [];
    if (search) {
      query += ' WHERE c.name ILIKE $1 OR c.phone ILIKE $1';
      params.push(`%${search}%`);
    }
    
    query += ' GROUP BY c.id ORDER BY total_spent DESC, c.created_at DESC';
    
    const result = await pool.query(query, params);
    res.json({ customers: result.rows.map(c => ({
      ...c,
      totalOrders: parseInt(c.total_orders),
      totalSpent: parseFloat(c.total_spent)
    })) });
  } catch (error) {
    console.error('Customers error:', error);
    res.status(500).json({ message: error.message });
  }
});

app.put('/api/customers/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'غير مصرح لك' });
  }
  
  try {
    const { id } = req.params;
    const { isBlocked } = req.body;
    
    const result = await pool.query(
      'UPDATE customers SET is_blocked = $1 WHERE id = $2 RETURNING *',
      [isBlocked, id]
    );
    
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'العميل غير موجود' });
    }
    
    res.json({ message: 'تم التحديث' });
  } catch (error) {
    console.error('Customer update error:', error);
    res.status(400).json({ message: error.message });
  }
});

// ===== 5. REPORTS =====
app.get('/api/reports/dashboard', authenticateToken, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    const statsResult = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE DATE(orders.created_at) = $1) as today_orders,
        COUNT(*) as total_orders,
        COUNT(*) FILTER (WHERE orders.status = 'pending') as pending_orders,
        (SELECT COUNT(*) FROM customers) as total_customers,
        (SELECT COUNT(*) FROM menu_items WHERE is_available = true) as menu_items_count,
        COALESCE(SUM(orders.total_amount) FILTER (WHERE DATE(orders.created_at) = $1), 0) as today_revenue,
        COALESCE(SUM(orders.total_amount), 0) as total_revenue
      FROM orders
    `, [today]);
    
    const ordersByType = await pool.query(`
      SELECT type, COUNT(*) as count 
      FROM orders 
      WHERE type IN ('delivery', 'pickup', 'dine-in')
      GROUP BY type
    `);
    
    const ordersByStatus = await pool.query(`
      SELECT status, COUNT(*) as count 
      FROM orders 
      GROUP BY status
    `);
    
    const stats = statsResult.rows[0];
    
    res.json({
      stats: {
        todayOrders: parseInt(stats.today_orders),
        totalOrders: parseInt(stats.total_orders),
        pendingOrders: parseInt(stats.pending_orders),
        totalCustomers: parseInt(stats.total_customers),
        menuItemsCount: parseInt(stats.menu_items_count),
        todayRevenue: parseFloat(stats.today_revenue),
        totalRevenue: parseFloat(stats.total_revenue),
        ordersByType: ordersByType.rows,
        ordersByStatus: ordersByStatus.rows
      }
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/reports/top-items', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        COALESCE(oi.name_ar, mi.name_ar) as "_id",
        SUM(oi.quantity) as totalQuantity,
        SUM(oi.price * oi.quantity) as totalRevenue
      FROM order_items oi
      LEFT JOIN menu_items mi ON oi.menu_item_id = mi.id
      GROUP BY oi.name_ar, mi.name_ar
      ORDER BY totalQuantity DESC 
      LIMIT 10
    `);
    
    res.json({ topItems: result.rows });
  } catch (error) {
    console.error('Top items error:', error);
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/reports/revenue', authenticateToken, async (req, res) => {
  try {
    const { period = 7 } = req.query;
    const result = await pool.query(`
      SELECT 
        DATE(created_at) as "_id",
        COALESCE(SUM(total_amount), 0) as revenue
      FROM orders 
      WHERE created_at >= NOW() - INTERVAL '$1 days'
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `, [period]);
    
    res.json({ revenue: result.rows });
  } catch (error) {
    console.error('Revenue error:', error);
    res.status(500).json({ message: error.message });
  }
});

// ===== ROOT
app.listen(PORT, () => {
  console.log(`🚀 Restaurant API running on http://localhost:${PORT}`);
  console.log(`📊 Supabase: ${process.env.SUPABASE_URL}`);
});