import { Router } from 'express';
import {
  getVolunteerAssignments,
  updateVolunteerAssignment,
  getVolunteerProfile,
} from '../controllers/volunteerController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateAssignmentSchema } from '../validators/schemas.js';

const router = Router();

router.use(protect, authorize('volunteer', 'admin'));

router.get('/assignments', getVolunteerAssignments);
router.patch('/assignments/:id', validate(updateAssignmentSchema), updateVolunteerAssignment);
router.get('/profile', getVolunteerProfile);

export default router;
