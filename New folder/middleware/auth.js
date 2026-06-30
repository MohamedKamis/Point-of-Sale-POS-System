import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  let token;
  
  if (req.headers.authorization?.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  
  if (!token) {
    return res.status(401).json({ success: false, message: 'مش مصرحلك' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-code');
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'المستخدم مش موجود' });
    }
    next();
  } catch (err) {
    res.status(401).json({ success: false, message: 'التوكن غلط' });
  }
};

export const adminOnly = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'الأدمن بس' });
  }
  next();
};