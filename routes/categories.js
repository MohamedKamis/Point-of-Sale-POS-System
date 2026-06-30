// routes/categories.js - PostgreSQL ✅
import express from 'express';
import Category from '../models/Category.js';
import { protect, adminOnly } from '../middleware/auth.js';

const categoriesRouter = express.Router();

// GET /api/categories - Active only
categoriesRouter.get('/', protect, async (req, res) => {
  try {
    const categories = await Category.findActive();
    res.json({ success: true, categories });
  } catch (err) {
    console.error('Categories GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/categories/all - All categories (admin)
categoriesRouter.get('/all', protect, adminOnly, async (req, res) => {
  try {
    const categories = await Category.findAll();
    res.json({ success: true, categories });
  } catch (err) {
    console.error('Categories ALL error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/categories (admin only)
categoriesRouter.post('/', protect, adminOnly, async (req, res) => {
  try {
    const category = await Category.create(req.body);
    res.status(201).json({ success: true, category });
  } catch (err) {
    if (err.message.includes('موجودة')) {
      return res.status(400).json({ success: false, message: err.message });
    }
    console.error('Categories POST error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/categories/:id (admin only)
categoriesRouter.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category)
      return res.status(404).json({ success: false, message: 'الفئة غير موجودة' });

    const updated = await Category.update(req.params.id, req.body);
    res.json({ success: true, category: updated });
  } catch (err) {
    console.error('Categories PUT error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/categories/:id (admin only) - Soft delete
categoriesRouter.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category)
      return res.status(404).json({ success: false, message: 'الفئة غير موجودة' });

    await Category.delete(req.params.id);
    res.json({ success: true, message: 'تم إلغاء تفعيل الفئة' });
  } catch (err) {
    console.error('Categories DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default categoriesRouter;