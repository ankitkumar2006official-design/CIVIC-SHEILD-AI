import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import {
  signToken,
  getUserRoles,
  ADMIN_ROLES,
  VERIFIER_ROLES,
  RESPONDER_ROLES,
} from '../middleware/auth.js';

const PORTAL_LABEL = {
  admin: 'Administrator',
  volunteer: 'Volunteer',
  citizen: 'Citizen',
};

const userCanEnterPortal = (roles, portal) => {
  if (portal === 'admin') return roles.some((r) => VERIFIER_ROLES.has(r));
  if (portal === 'volunteer') return roles.some((r) => RESPONDER_ROLES.has(r));
  if (portal === 'citizen') return roles.includes('citizen');
  return false;
};

const resolveActiveRoleForPortal = (roles, portal) => {
  if (portal === 'admin') return roles.find((r) => ADMIN_ROLES.has(r)) || roles.find((r) => VERIFIER_ROLES.has(r)) || roles[0];
  if (portal === 'volunteer') return roles.find((r) => RESPONDER_ROLES.has(r)) || roles[0];
  if (portal === 'citizen') return 'citizen';
  return roles[0];
};

export const register = async (req, res, next) => {
  try {
    const { name, email, password, role, phone, city, serviceArea, skills } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    // Security safeguard: explicitly restrict self-registration to citizen or volunteer
    const assignedRole = role === 'volunteer' ? 'volunteer' : 'citizen';

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: assignedRole,
      roles: [assignedRole],
      phone,
      location: {
        city: city || '',
        serviceArea: serviceArea || '',
      },
      skills: assignedRole === 'volunteer' ? skills : [],
      availability: assignedRole === 'volunteer' ? 'available' : 'offline',
    });

    const token = signToken(user, assignedRole);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      activeRole: assignedRole,
      roles: user.getNormalizedRoles(),
      user: user.toSafeJSON(assignedRole),
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password, requestedRole } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Contact an administrator.',
      });
    }

    // Gate dedicated hackathon_demo administrator account behind DEMO_ADMIN_ENABLED
    if (user.accountType === 'hackathon_demo' && !env.DEMO_ADMIN_ENABLED) {
      return res.status(403).json({
        success: false,
        message: 'The Hackathon Demo Administrator account is currently disabled in this environment.',
      });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const roles = getUserRoles(user);
    if (requestedRole && !userCanEnterPortal(roles, requestedRole)) {
      const label = PORTAL_LABEL[requestedRole] || requestedRole;
      return res.status(403).json({
        success: false,
        message:
          requestedRole === 'admin'
            ? 'This account does not have administrator permissions.'
            : `Your account does not currently have ${label} access. Contact an authorized administrator to request this role.`,
      });
    }

    const activeRole = requestedRole
      ? resolveActiveRoleForPortal(roles, requestedRole)
      : user.role || roles[0];

    const token = signToken(user, activeRole);

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      activeRole,
      roles,
      user: user.toSafeJSON(activeRole),
    });
  } catch (err) {
    next(err);
  }
};

export const switchActiveRole = async (req, res, next) => {
  try {
    const { activeRole: requestedPortal } = req.body;
    const roles = getUserRoles(req.user);

    // Strictly verify against fresh DB-backed roles — NEVER grants new roles
    if (!userCanEnterPortal(roles, requestedPortal)) {
      const label = PORTAL_LABEL[requestedPortal] || requestedPortal;
      return res.status(403).json({
        success: false,
        message: `Your account does not currently have ${label} access. Contact an authorized administrator to request this role.`,
      });
    }

    const nextActiveRole = resolveActiveRoleForPortal(roles, requestedPortal);
    const token = signToken(req.user, nextActiveRole);

    res.json({
      success: true,
      message: `Switched active portal to ${PORTAL_LABEL[requestedPortal] || nextActiveRole}.`,
      token,
      activeRole: nextActiveRole,
      roles,
      user: req.user.toSafeJSON(nextActiveRole),
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res) => {
  const roles = req.userRoles || getUserRoles(req.user);
  res.json({
    success: true,
    activeRole: req.activeRole || req.user.role,
    roles,
    user: req.user.toSafeJSON(req.activeRole),
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const updates = {};
    const { name, phone, address, city, serviceArea, skills, availability } = req.body;

    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (address !== undefined) updates['location.address'] = address;
    if (city !== undefined) updates['location.city'] = city;
    if (serviceArea !== undefined) updates['location.serviceArea'] = serviceArea;
    if (req.user.hasRole?.('volunteer') || req.user.hasRole?.('responder') || req.user.role === 'volunteer') {
      if (skills !== undefined) updates.skills = skills;
      if (availability !== undefined) updates.availability = availability;
    }
    if (req.body.preferredLanguage !== undefined) {
      updates.preferredLanguage = req.body.preferredLanguage;
    }
    if (req.body.notificationPreferences !== undefined) {
      updates.notificationPreferences = {
        ...req.user.notificationPreferences?.toObject?.(),
        ...req.body.notificationPreferences,
      };
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordChangedAt = new Date();
    await user.save();

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

export const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image file.' });
    }
    const profileImage = `/uploads/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { profileImage } },
      { new: true }
    );
    res.json({ success: true, message: 'Profile picture updated.', user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
};

export const addSavedLocation = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $push: { savedLocations: req.body } },
      { new: true, runValidators: true }
    );
    res.status(201).json({
      success: true,
      message: 'Location saved.',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

export const removeSavedLocation = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $pull: { savedLocations: { _id: req.params.locId } } },
      { new: true }
    );
    res.json({
      success: true,
      message: 'Saved location removed.',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};
