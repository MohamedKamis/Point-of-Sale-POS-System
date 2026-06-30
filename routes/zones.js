import express from 'express';
import Zone from '../models/Zone.js';
import { protect, adminOnly } from '../middleware/auth.js';

const routerZones = express.Router();

// ─────────────────────────────────────────────────────────
// GET /api/zones
// Query params: ?isActive=true|false
// ─────────────────────────────────────────────────────────
routerZones.get('/', async (req, res) => {
  try {
    const { isActive } = req.query;
    const filter = {};
    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }

    const zones = await Zone.findAll(filter);
    res.json({ success: true, count: zones.length, zones });
  } catch (err) {
    console.error('Zones GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/zones/stats
// ─────────────────────────────────────────────────────────
routerZones.get('/stats', protect, adminOnly, async (req, res) => {
  try {
    const stats = await Zone.getStats();
    res.json({ success: true, stats });
  } catch (err) {
    console.error('Zones GET stats error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/zones/:id
// ─────────────────────────────────────────────────────────
routerZones.get('/:id', protect, async (req, res) => {
  try {
    const zone = await Zone.findById(req.params.id);
    if (!zone) {
      return res.status(404).json({ success: false, message: 'المنطقة غير موجودة' });
    }
    res.json({ success: true, zone });
  } catch (err) {
    console.error('Zones GET/:id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// POST /api/zones
// ─────────────────────────────────────────────────────────
routerZones.post('/', protect, adminOnly, async (req, res) => {
  try {
    const { name, description, price, nightPrice, minOrder, maxOrders, eta, isActive } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'اسم المنطقة مطلوب' });
    }
    if (price === undefined || isNaN(parseFloat(price))) {
      return res.status(400).json({ success: false, message: 'سعر التوصيل مطلوب' });
    }

    const zone = await Zone.create({
      name: name.trim(),
      description: description?.trim() || null,
      price: parseFloat(price),
      nightPrice: nightPrice ? parseFloat(nightPrice) : null,
      minOrder:   minOrder   ? parseFloat(minOrder)   : 0,
      maxOrders:  maxOrders  ? parseInt(maxOrders)    : null,
      eta:        eta        || null,
      isActive:   isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({ success: true, zone });
  } catch (err) {
    console.error('Zones POST error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// PUT /api/zones/:id
// ─────────────────────────────────────────────────────────
routerZones.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const { name, description, price, nightPrice, minOrder, maxOrders, eta, isActive } = req.body;

    const fields = {};
    if (name        !== undefined) fields.name        = name.trim();
    if (description !== undefined) fields.description = description?.trim() || null;
    if (price       !== undefined) fields.price       = parseFloat(price);
    if (nightPrice  !== undefined) fields.nightPrice  = nightPrice ? parseFloat(nightPrice) : null;
    if (minOrder    !== undefined) fields.minOrder    = parseFloat(minOrder) || 0;
    if (maxOrders   !== undefined) fields.maxOrders   = maxOrders ? parseInt(maxOrders) : null;
    if (eta         !== undefined) fields.eta         = eta || null;
    if (isActive    !== undefined) fields.isActive    = Boolean(isActive);

    const zone = await Zone.update(req.params.id, fields);
    if (!zone) {
      return res.status(404).json({ success: false, message: 'المنطقة غير موجودة' });
    }
    res.json({ success: true, zone });
  } catch (err) {
    console.error('Zones PUT error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// PATCH /api/zones/:id/toggle
// تفعيل / تعطيل بضغطة واحدة
// ─────────────────────────────────────────────────────────
routerZones.patch('/:id/toggle', protect, adminOnly, async (req, res) => {
  try {
    const zone = await Zone.toggleActive(req.params.id);
    if (!zone) {
      return res.status(404).json({ success: false, message: 'المنطقة غير موجودة' });
    }
    res.json({ success: true, zone });
  } catch (err) {
    console.error('Zones PATCH toggle error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────
// DELETE /api/zones/:id
// ─────────────────────────────────────────────────────────
routerZones.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const deleted = await Zone.delete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'المنطقة غير موجودة' });
    }
    res.json({ success: true, message: 'تم حذف المنطقة بنجاح' });
  } catch (err) {
    console.error('Zones DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default routerZones;
