// routes/printers.js - PostgreSQL ✅
import express from 'express';
import Printer from '../models/Printer.js';
import { protect, adminOnly } from '../middleware/auth.js';

const printerRouter = express.Router();

// GET /api/printers - Active only
printerRouter.get('/', protect, async (req, res) => {
  try {
    const printers = await Printer.findActive();
    res.json({ success: true, printers });
  } catch (err) {
    console.error('Printers GET error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/printers/all - All printers (admin)
printerRouter.get('/all', protect, adminOnly, async (req, res) => {
  try {
    // console.log("printerssss");
    
    const printers = await Printer.findAll();
    res.json({ success: true, printers });
  } catch (err) {
    console.error('Printers ALL error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/printers
printerRouter.post('/', protect, adminOnly, async (req, res) => {
  try {
    const printer = await Printer.create(req.body);
    // console.log(printer);
    
    res.status(201).json({ success: true, printer });
  } catch (err) {
    console.error('Printers POST error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/printers/:id
printerRouter.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const printer = await Printer.update(req.params.id, req.body);
    if (!printer)
      return res.status(404).json({ success: false, message: 'الطابعة غير موجودة' });
    
    res.json({ success: true, printer });
  } catch (err) {
    console.error('Printers PUT error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/printers/:id - Soft delete
printerRouter.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const success = await Printer.delete(req.params.id);
    if (!success)
      return res.status(404).json({ success: false, message: 'الطابعة غير موجودة' });
    
    res.json({ success: true, message: 'تم إلغاء تفعيل الطابعة' });
  } catch (err) {
    console.error('Printers DELETE error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/printers/:id/default - Set as default
printerRouter.put('/:id/default', protect, adminOnly, async (req, res) => {
  try {
    const printer = await Printer.setDefault(req.params.id);
    if (!printer)
      return res.status(404).json({ success: false, message: 'الطابعة غير موجودة' });
    
    res.json({ success: true, printer, message: 'تم تعيين الطابعة كافتراضية' });
  } catch (err) {
    console.error('Printers DEFAULT error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default printerRouter;