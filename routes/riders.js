import express           from 'express';
import multer            from 'multer';
import path              from 'path';
import fs                from 'fs';
import Rider             from '../models/Rider.js';
import { protect, adminOnly } from '../middleware/auth.js';

const routerRiders = express.Router();

// ─── Multer config ───────────────────────────────────────────
const storage = multer.diskStorage({
  destination(req, file, cb) {
    const dir = 'frontend/riders';
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(req, file, cb) {
    const ext  = path.extname(file.originalname);
    const name = `${file.fieldname}-${Date.now()}${ext}`;
    cb(null, name);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const allowed = /jpeg|jpg|png|webp/;
    const ok = allowed.test(path.extname(file.originalname).toLowerCase())
            && allowed.test(file.mimetype);
    ok ? cb(null, true) : cb(new Error('الملف المسموح به: JPG, PNG فقط'));
  },
});

const uploadFields = upload.fields([
  { name: 'nid_image',     maxCount: 2 },
  { name: 'license_image', maxCount: 1 },
  { name: 'photo',         maxCount: 1 },
]);

function extractUrls(files = {}) {
  const get = (field) =>
    files[field]?.[0] ? `riders/${files[field][0].filename}` : undefined;
  return {
    nid_image_url:     get('nid_image'),
    license_image_url: get('license_image'),
    photo_url:         get('photo'),
  };
}

// ─── GET /api/riders ────────────────────────────────────────
routerRiders.get('/', async (req, res) => {
  try {
    const { is_active, search } = req.query;
    const riders = await Rider.findWithFilter({ is_active, search });
    res.json({ success: true, count: riders.length, riders });
  } catch (err) {
    console.error('Riders GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/riders/queue ───────────────────────────────────
// ⚠️ لازم تكون قبل /:id
routerRiders.get('/queue', protect, async (req, res) => {
  try {
    const riders = await Rider.findQueue();
    res.json({ success: true, count: riders.length, riders });
  } catch (err) {
    console.error('Riders queue error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/riders/:id ─────────────────────────────────────
routerRiders.get('/:id', protect, async (req, res) => {
  try {
    const rider = await Rider.findById(req.params.id);
    if (!rider) return res.status(404).json({ success: false, message: 'الطيار غير موجود' });
    res.json({ success: true, rider });
  } catch (err) {
    console.error('Rider GET by id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/riders ────────────────────────────────────────
routerRiders.post('/', uploadFields, async (req, res) => {
  try {
    const urls  = extractUrls(req.files);
    const rider = await Rider.create({ ...req.body, ...urls });
    res.status(201).json({ success: true, rider });
  } catch (err) {
    console.error('Rider POST error:', err);
    if (err.code === '23505') {
      const field = err.constraint?.includes('phone') ? 'الهاتف' : 'رقم البطاقة';
      return res.status(409).json({ success: false, message: `${field} مسجل مسبقاً` });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── PUT /api/riders/:id ─────────────────────────────────────
routerRiders.put('/:id', protect, adminOnly, uploadFields, async (req, res) => {
  try {
    const urls = extractUrls(req.files);
    const data = { ...req.body };
    Object.keys(urls).forEach(k => { if (urls[k]) data[k] = urls[k]; });
    const rider = await Rider.update(req.params.id, data);
    if (!rider) return res.status(404).json({ success: false, message: 'الطيار غير موجود' });
    res.json({ success: true, rider });
  } catch (err) {
    console.error('Rider PUT error:', err);
    if (err.code === '23505') {
      const field = err.constraint?.includes('phone') ? 'الهاتف' : 'رقم البطاقة';
      return res.status(409).json({ success: false, message: `${field} مسجل مسبقاً` });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── PATCH /api/riders/:id/toggle ────────────────────────────
routerRiders.patch('/:id/toggle', protect, adminOnly, async (req, res) => {
  try {
    const rider = await Rider.toggleActive(req.params.id);
    if (!rider) return res.status(404).json({ success: false, message: 'الطيار غير موجود' });
    res.json({ success: true, rider });
  } catch (err) {
    console.error('Rider PATCH toggle error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── DELETE /api/riders/:id ───────────────────────────────────
routerRiders.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const deleted = await Rider.delete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'الطيار غير موجود' });
    res.json({ success: true, message: 'تم حذف الطيار', id: deleted.id });
  } catch (err) {
    console.error('Rider DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default routerRiders;