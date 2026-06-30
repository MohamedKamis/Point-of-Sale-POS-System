// routes/menu.js - PostgreSQL ✅
import express from 'express';
import MenuItem from '../models/MenuItem.js';
import Category from '../models/Category.js';
import { protect, adminOnly } from '../middleware/auth.js';

const routerMenu = express.Router();

// ─── GET /api/menu ────────────────────────────────────────
routerMenu.get('/', protect, async (req, res) => {
  try {
    const { category, available } = req.query;
    const items = await MenuItem.findWithFilter({ category, available });
    res.json({ success: true, count: items.length, items });
  } catch (err) {
    console.error('Menu GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/menu/bulk ────────────────────────────────
// ⚠️ لازم يكون قبل /:id عشان Express ميعتبرش "bulk" هو الـ id
routerMenu.post('/bulk', protect, adminOnly, async (req, res) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || !items.length)
      return res.status(400).json({ success: false, message: 'أرسل array من الأصناف' });

    if (items.length > 500)
      return res.status(400).json({ success: false, message: 'الحد الأقصى 500 صنف' });

    let inserted = 0, updated = 0, failed = 0;

    for (const item of items) {
      try {
        if (item.sku) {
          await MenuItem.upsertBySku(item.sku, item);
          updated++;
        } else {
          await MenuItem.create(item);
          inserted++;
        }
      } catch (e) {
        failed++;
      }
    }

    res.status(201).json({
      success: true,
      message: `تم إضافة ${inserted} صنف جديد، تحديث ${updated}، فشل ${failed}`,
      inserted, updated, failed
    });
  } catch (err) {
    console.error('Menu BULK error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/menu ──────────────────────────────────────
routerMenu.post('/', protect, adminOnly, async (req, res) => {
  try {
    await validateCategory(req.body.category);
    const item = await MenuItem.create(req.body);
    res.status(201).json({ success: true, item });
  } catch (err) {
    console.error('Menu POST error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// ─── GET /api/menu/:id ────────────────────────────────────
routerMenu.get('/:id', protect, async (req, res) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item)
      return res.status(404).json({ success: false, message: 'الصنف غير موجود' });
    res.json({ success: true, item });
  } catch (err) {
    console.error('Menu GET/:id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── PUT /api/menu/:id ───────────────────────────────────
routerMenu.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    if (req.body.category) {
      await validateCategory(req.body.category);
    }
    const item = await MenuItem.update(req.params.id, req.body);
    if (!item)
      return res.status(404).json({ success: false, message: 'الصنف غير موجود' });
    res.json({ success: true, item });
  } catch (err) {
    console.error('Menu PUT error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// ─── DELETE /api/menu/:id ────────────────────────────────
routerMenu.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const success = await MenuItem.delete(req.params.id);
    if (!success)
      return res.status(404).json({ success: false, message: 'الصنف غير موجود' });
    res.json({ success: true, message: 'تم حذف الصنف بنجاح' });
  } catch (err) {
    console.error('Menu DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── HELPERS ─────────────────────────────────────────────
async function validateCategory(categoryName) {
  const categories = await Category.findActive();
  const validCats = categories.map(c => c.name);
  if (!validCats.includes(categoryName)) {
    throw new Error(`الفئة "${categoryName}" غير موجودة أو غير نشطة`);
  }
}

export default routerMenu;