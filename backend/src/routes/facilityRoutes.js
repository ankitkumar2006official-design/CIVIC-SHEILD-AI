import { Router } from 'express';
import { getFacilities, createFacility, verifyFacility } from '../controllers/facilityController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createFacilitySchema } from '../validators/schemas.js';

const router = Router();

router.get('/', getFacilities);
router.post('/', protect, validate(createFacilitySchema), createFacility);
router.patch('/:id/verify', protect, authorize('admin'), verifyFacility);

export default router;
