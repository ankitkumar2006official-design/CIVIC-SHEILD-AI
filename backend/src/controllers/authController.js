import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';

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
      phone,
      location: {
        city: city || '',
        serviceArea: serviceArea || '',
      },
      skills: assignedRole === 'volunteer' ? skills : [],
      availability: assignedRole === 'volunteer' ? 'available' : 'offline',
    });

    const token = signToken(user);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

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

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user);

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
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
    if (req.user.role === 'volunteer') {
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
