import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, normalizeRoles } from '../models/User.js';

export const ADMIN_ROLES = new Set(['admin', 'super_admin', 'department_admin']);
export const VERIFIER_ROLES = new Set(['admin', 'super_admin', 'department_admin', 'verifier']);
export const RESPONDER_ROLES = new Set(['volunteer', 'responder']);

export const isAdminRole = (role) => ADMIN_ROLES.has(role);

export const isHackathonDemoAccount = (user) =>
  Boolean(user && (user.accountType === 'hackathon_demo' || user.isDemo === true));

/**
 * Safety sandbox for hackathon_demo administrator accounts:
 * - Forces read queries to simulated [DEMO] records only (never exposes real citizens).
 * - Blocks sensitive account/role/broadcast/department mutations.
 */
export const guardDemoAdmin = (req, res, next) => {
  if (!isHackathonDemoAccount(req.user)) return next();

  const path = req.path || '';
  const method = (req.method || '').toUpperCase();

  // Force demo-only read scope
  if (method === 'GET') {
    req.query.includeDemo = 'only';
    req.demoRestricted = true;
    return next();
  }

  // Block sensitive user/role/system-wide mutations
  const blockedPatterns = [
    /^\/users\/[^/]+\/status$/,
    /^\/users\/[^/]+\/roles$/,
    /^\/notifications\/broadcast$/,
    /^\/departments(\/[^/]+)?$/,
  ];
  if (blockedPatterns.some((rx) => rx.test(path))) {
    return res.status(403).json({
      success: false,
      message:
        'Hackathon demo administrator accounts cannot modify user accounts, roles, departments, or send system broadcasts.',
    });
  }

  req.demoRestricted = true;
  next();
};

export const getUserRoles = (user) =>
  typeof user?.getNormalizedRoles === 'function'
    ? user.getNormalizedRoles()
    : normalizeRoles(user?.roles, user?.role || 'citizen');

export const userHasAnyRole = (user, targets = []) => {
  const userRoles = getUserRoles(user);
  return userRoles.some(
    (r) =>
      targets.includes(r) ||
      (targets.includes('admin') && ADMIN_ROLES.has(r)) ||
      (targets.includes('volunteer') && RESPONDER_ROLES.has(r))
  );
};

export const signToken = (user, activeRole = null) => {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured on the server.');
  }
  const roles = getUserRoles(user);
  const resolvedActive =
    activeRole && roles.includes(activeRole) ? activeRole : user.role || roles[0];

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: resolvedActive,
      activeRole: resolvedActive,
      roles,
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

    // Always re-read authoritative roles from DB so revoked roles take effect immediately
    const roles = getUserRoles(user);
    const claimActive = decoded.activeRole || decoded.role;
    const activeRole = claimActive && roles.includes(claimActive) ? claimActive : roles[0];

    req.user = user;
    req.userRoles = roles;
    req.activeRole = activeRole;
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

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const effectiveRoles = req.userRoles || getUserRoles(req.user);
  const allowed = effectiveRoles.some(
    (userRole) =>
      roles.includes(userRole) ||
      (roles.includes('admin') && ADMIN_ROLES.has(userRole)) ||
      (roles.includes('volunteer') && RESPONDER_ROLES.has(userRole))
  );
  if (!allowed) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You do not have permission for this action.',
    });
  }
  next();
};
