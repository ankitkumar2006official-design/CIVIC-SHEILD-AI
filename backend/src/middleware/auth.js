import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export const signToken = (user) => {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured on the server.');
  }
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
};

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing.',
      });
    }

    const decoded = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists or has been deactivated.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message:
        err.name === 'TokenExpiredError'
          ? 'Session expired. Please log in again.'
          : 'Invalid authentication token.',
    });
  }
};

export const ADMIN_ROLES = new Set(['admin', 'super_admin', 'department_admin']);
export const VERIFIER_ROLES = new Set(['admin', 'super_admin', 'department_admin', 'verifier']);
export const RESPONDER_ROLES = new Set(['volunteer', 'responder']);

export const isAdminRole = (role) => ADMIN_ROLES.has(role);

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const userRole = req.user.role;
  const allowed =
    roles.includes(userRole) ||
    (roles.includes('admin') && ADMIN_ROLES.has(userRole)) ||
    (roles.includes('volunteer') && RESPONDER_ROLES.has(userRole));
  if (!allowed) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You do not have permission for this action.',
    });
  }
  next();
};
