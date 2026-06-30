// models/Order.js - PostgreSQL كامل مع drawerId ✅
import { pool } from '../db.js';
import Drawer from './Drawer.js';  // ✅ Import Drawer

export default class Order {
  // ─── GENERATE ORDER NUMBER ──────────────────────────────
  static async generateOrderNumber() {
    try {
      const result = await pool.query('SELECT COUNT(*) as count FROM orders');
      const count = parseInt(result.rows[0].count) + 1;
      return String(count).padStart(4, '0');
    } catch (err) {
      console.error('Order.generateOrderNumber error:', err);
      return '0001';
    }
  }

  // ─── FIND WITH FILTER (محسن مع drawerId) ────────────────
  static async findWithFilter({ status, type, date, drawerId, isPaid } = {}) {
    try {
      let query = `SELECT * FROM orders WHERE 1=1`;
      const values = [];

      if (status) {
        query += ` AND status = $${values.length + 1}`;
        values.push(status);
      }
      if (type) {
        query += ` AND type = $${values.length + 1}`;
        values.push(type);
      }
      if (date) {
        const start = `${date} 00:00:00`;
        const end = `${date} 23:59:59`;
        query += ` AND "createdAt" BETWEEN $${values.length + 1} AND $${values.length + 2}`;
        values.push(start, end);
      }
      if (drawerId) {
        query += ` AND "drawerId" = $${values.length + 1}`;
        values.push(parseInt(drawerId));
      }
      if (isPaid !== undefined) {
        query += ` AND "isPaid" = $${values.length + 1}`;
        values.push(Boolean(isPaid));
      }

      query += ` ORDER BY "createdAt" DESC`;

      const result = await pool.query(query, values);
      return result.rows;
    } catch (err) {
      console.error('Order.findWithFilter error:', err);
      return [];
    }
  }

  // ─── FIND BY ID ─────────────────────────────────────────
  static async findById(id) {
    try {
      const result = await pool.query(
        `SELECT * FROM orders WHERE id = $1`,
        [id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Order.findById error:', err);
      return null;
    }
  }

  // ─── CREATE (مع drawerId) ───────────────────────────────
  static async create(data) {
    try {
      const orderNumber = await Order.generateOrderNumber();
      
      const {
        customer, items, type, status = 'pending', totalAmount,
        deliveryFee = 0, notes = '', estimatedTime = 30,
        assignedTo, shiftId, paymentMethod = 'cash', isGift = false,
        discount = { type: 'fixed', value: 0, amount: 0 },
        isPaid = false, tableNumber, drawerId,  // ✅ drawerId
        timings = {}
      } = data;

      // Default timings
      const fullTimings = {
        orderedat: new Date().toISOString(),
        prepstartat: timings.prepstartat || null,
        readyat: timings.readyat || null,
        deliveredat: timings.deliveredat || null,
        preptime: timings.preptime || 15
      };

      const result = await pool.query(
        `INSERT INTO orders (
          "orderNumber", customer, items, type, status, "totalAmount",
          "deliveryFee", notes, "estimatedTime", "assignedTo", 
          "shiftId", "paymentMethod", "isGift", discount, "isPaid", 
          "paidAt", "tableNumber", timings, "drawerId"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
         RETURNING *`,
        [
          orderNumber,
          JSON.stringify(customer),
          JSON.stringify(items),
          type,
          status,
          parseFloat(totalAmount || 0),
          parseFloat(deliveryFee || 0),
          notes || '',
          parseInt(estimatedTime || 30),
          assignedTo ? parseInt(assignedTo) : null,
          shiftId ? parseInt(shiftId) : null,
          paymentMethod,
          Boolean(isGift),
          JSON.stringify(discount),
          Boolean(isPaid),
          isPaid ? new Date().toISOString() : null,
          tableNumber ? parseInt(tableNumber) : null,
          JSON.stringify(fullTimings),
          drawerId ? parseInt(drawerId) : null  // ✅ drawerId
        ]
      );

      return result.rows[0];
    } catch (err) {
      console.error('Order.create error:', err);
      throw err;
    }
  }

  // ─── UPDATE (مُصحح + drawerId) ──────────────────────────
  static async update(id, data) {
    try {
      const values = [id];
      const setClause = [];

      // الحقول الأساسية ✅ إصلاح الشرط
      if (data.status !== undefined) {  // ✅ مُصحح
        setClause.push(`status = $${values.length + 1}`);
        values.push(data.status);
      }
      if (data.type !== undefined) {
        setClause.push(`type = $${values.length + 1}`);
        values.push(data.type);
      }
      if (data.totalamount !== undefined) {
        setClause.push(`"totalAmount" = $${values.length + 1}`);
        values.push(parseFloat(data.totalamount));
      }
      if (data.deliveryfee !== undefined) {
        setClause.push(`"deliveryFee" = $${values.length + 1}`);
        values.push(parseFloat(data.deliveryfee));
      }

      // الحقول الجديدة
      if (data.shiftid !== undefined) {
        setClause.push(`"shiftId" = $${values.length + 1}`);
        values.push(data.shiftid ? parseInt(data.shiftid) : null);
      }
      if (data.paymentmethod !== undefined) {
        setClause.push(`"paymentMethod" = $${values.length + 1}`);
        values.push(data.paymentmethod);
      }
      if (data.isgift !== undefined) {
        setClause.push(`"isGift" = $${values.length + 1}`);
        values.push(Boolean(data.isgift));
      }
      if (data.discount !== undefined) {
        setClause.push(`discount = $${values.length + 1}`);
        values.push(JSON.stringify(data.discount));
      }
      if (data.ispaid !== undefined) {
        setClause.push(`"isPaid" = $${values.length + 1}`);
        values.push(Boolean(data.ispaid));
        setClause.push(`"paidAt" = $${values.length + 1}`);
        values.push(data.ispaid ? new Date().toISOString() : null);
      }
      if (data.tablenumber !== undefined) {
        setClause.push(`"tableNumber" = $${values.length + 1}`);
        values.push(data.tablenumber ? parseInt(data.tablenumber) : null);
      }
      if (data.timings !== undefined) {
        setClause.push(`timings = $${values.length + 1}`);
        values.push(JSON.stringify(data.timings));
      }
      // ✅ drawerId support
      if (data.drawerid !== undefined) {
        setClause.push(`"drawerId" = $${values.length + 1}`);
        values.push(data.drawerid ? parseInt(data.drawerid) : null);
      }

      if (!setClause.length) {
        throw new Error('لا يوجد بيانات للتحديث');
      }

      const result = await pool.query(
        `UPDATE orders SET ${setClause.join(', ')}, "updatedAt" = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        values
      );

      return result.rows[0] || null;
    } catch (err) {
      console.error('Order.update error:', err);
      throw err;
    }
  }
// ─── ADD ITEMS TO EXISTING ORDER ────────────────────────
static async addItems(id, newItems, staffId = null, staffName = null) {
  try {
    const { rows: [order] } = await pool.query(
      `SELECT * FROM orders WHERE id = $1`, [id]
    );
    if (!order) throw new Error('الأوردر مش موجود');
    if (order.status !== 'preparing') throw new Error('الأوردر مش في المطبخ — مينفعش تضيف عليه');

    // دمج الأيتمز
    const existingItems = order.items || [];
    for (const newItem of newItems) {
      const existing = existingItems.find(i => String(i.menuItem) === String(newItem.menuItem));
      if (existing) {
        existing.quantity += newItem.quantity;
      } else {
        existingItems.push(newItem);
      }
    }

    // إعادة حساب الـ totalAmount
    const itemsTotal = existingItems.reduce((sum, i) => sum + (i.price * i.quantity), 0);
    const newTotal   = itemsTotal + parseFloat(order.deliveryFee || 0);

    // سجّل الـ modification
    const modifications = order.modifications || [];
    modifications.push({
      addedAt:   new Date().toISOString(),
      addedBy:   staffId,
      staffName: staffName || 'غير معروف',
      items:     newItems.map(i => ({
        name:     i.name,
        quantity: i.quantity,
        price:    i.price
      })),
      totalBefore: parseFloat(order.totalAmount),
      totalAfter:  newTotal
    });

    const { rows: [updated] } = await pool.query(
      `UPDATE orders 
       SET items = $1, "totalAmount" = $2, modifications = $3, "updatedAt" = CURRENT_TIMESTAMP
       WHERE id = $4 RETURNING *`,
      [JSON.stringify(existingItems), newTotal, JSON.stringify(modifications), id]
    );

    return updated;
  } catch (err) {
    console.error('Order.addItems error:', err);
    throw err;
  }
}
  // ─── UPDATE STATUS ──────────────────────────────────────
  static async updateStatus(id, status) {
    try {
      const result = await pool.query(
        `UPDATE orders SET status = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
        [status, id]
      );
      return result.rows[0] || null;
    } catch (err) {
      console.error('Order.updateStatus error:', err);
      throw err;
    }
  }

  // ─── DELETE ─────────────────────────────────────────────
  static async delete(id) {
    try {
      const result = await pool.query(
        `DELETE FROM orders WHERE id = $1 RETURNING id`,
        [id]
      );
      return result.rows.length > 0;
    } catch (err) {
      console.error('Order.delete error:', err);
      throw err;
    }
  }
}