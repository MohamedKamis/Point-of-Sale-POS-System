// middleware/auth.js - محدّث ومحسّن ✅
import jwt from 'jsonwebtoken';
import User from '../models/User.js';  // ← User class بتاعك
import { jwtSecret } from '../db.js';  // ← db.js بتاعك
import Device from '../models/Device.js';


export const protect = async (req, res, next) => {
  let token;

  // استخراج التوكن من Header
  if (req.headers.authorization?.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  
  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'غير مصرح، يرجى تسجيل الدخول' 
    });
  }

  try {
    // فك تشفير التوكن
    const decoded = jwt.verify(token, jwtSecret);
     
    if (!decoded?.id) {
      return res.status(401).json({ 
        success: false, 
        message: 'توكن غير صالح' 
      });
    }

    // ✅ User.findById بتاعك - بيرجع cleanUser مع permissions
    req.user = await User.findById(decoded.id);
    
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'المستخدم غير موجود' 
      });
    }

    next();
  } catch (err) {
    console.error('💥 JWT Error:', err.message);
    return res.status(401).json({ 
      success: false, 
      message: 'توكن غير صالح' 
    });
  }
};

// ✅ Admin Only - يشتغل مع role
export const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(403).json({ 
      success: false, 
      message: 'غير مصرح' 
    });
  }

  if (!['admin', 'superAdmin'].includes(req.user.role)) {
    return res.status(403).json({ 
      success: false, 
      message: 'هذا الإجراء مخصص للمشرفين فقط' 
    });
  }

  next();
};

// ✅ Super Admin Only
export const superAdminOnly = (req, res, next) => {
  if (req.user?.role !== 'superAdmin') {
    return res.status(403).json({ 
      success: false, 
      message: 'هذا الإجراء مخصص للأدمن الرئيسي فقط' 
    });
  }
  next();
};

export const deviceAuth = async (req, res, next) => {
  try {
    // const deviceKey = req.body.deviceKey || req.headers['x-device-key'];

     const token = req.headers['x-device-token'] || req.body.deviceToken;

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'device token مطلوب' 
      });
    }

    // ② decode التوكن
    const decoded = jwt.verify(token, jwtSecret);
    
    if (!decoded?.deviceKey) {
      return res.status(401).json({ 
        success: false, 
        message: 'توكن الجهاز غير صالح' 
      });
    }
    req.device = decoded.deviceKey; // ✅ حط الجهاز في الـ request
    // req.deviceKey = code ; // ✅ حط الجهاز في الـ request
    next();
  } catch (err) {
    console.error('Device auth error:', err);
    return res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};

// ✅ Permission Check - يشتغل مع req.user.permissions
export const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.user?.permissions?.[permission]) {
      return res.status(403).json({ 
        success: false, 
        message: `غير مصرح بهذا الإجراء (${permission})` 
      });
    }
    next();
  };
};

// ✅ Shift Permissions (للـ cashiers)
export const canStartShift = (req, res, next) => {
  if (!req.user?.permissions?.startWorkCash) {
    return res.status(403).json({ 
      success: false, 
      message: 'غير مصرح بفتح وردية' 
    });
  }
  next();
};

export const canCloseShift = (req, res, next) => {
  if (!req.user?.permissions?.endWorkCash) {
    return res.status(403).json({ 
      success: false, 
      message: 'غير مصرح بإغلاق وردية' 
    });
  }
  next();
};

// ✅ Order Permissions
export const canCreateOrder = (req, res, next) => {
  if (!req.user?.permissions?.canCreateOrder) {
    return res.status(403).json({ 
      success: false, 
      message: 'غير مصرح بإنشاء أوردر' 
    });
  }
  next();
};

export const canCancelOrder = (req, res, next) => {
  if (!req.user?.permissions?.canCancelOrder) {
    return res.status(403).json({ 
      success: false, 
      message: 'غير مصرح بإلغاء أوردر' 
    });
  }
  next();
};