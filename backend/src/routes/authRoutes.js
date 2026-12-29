import { Router } from 'express';
import {
  register,
  login,
  switchActiveRole,
  getMe,
  updateProfile,
  changePassword,
  uploadAvatar,
  addSavedLocation,
  removeSavedLocation,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { uploadProfileAvatar } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  registerSchema,
  loginSchema,
  switchRoleSchema,
  updateProfileSchema,
  changePasswordSchema,
  savedLocationSchema,
} from '../validators/schemas.js';

const router = Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/switch-role', protect, validate(switchRoleSchema), switchActiveRole);
router.get('/me', protect, getMe);
router.patch('/profile', protect, validate(updateProfileSchema), updateProfile);
router.post('/change-password', protect, validate(changePasswordSchema), changePassword);
router.post('/avatar', protect, uploadProfileAvatar.single('avatar'), uploadAvatar);
router.post('/saved-locations', protect, validate(savedLocationSchema), addSavedLocation);
router.delete('/saved-locations/:locId', protect, removeSavedLocation);

export default router;
