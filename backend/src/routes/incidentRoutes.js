import { Router } from 'express';
import {
  createIncident,
  getIncidents,
  getPublicVerifiedIncidents,
  getMyReports,
  getNearbyIncidents,
  getIncidentById,
  updateIncidentStatus,
} from '../controllers/incidentController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadIncidentImages } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { createIncidentSchema, updateIncidentStatusSchema } from '../validators/schemas.js';

const router = Router();

// Public verified feed for landing page preview map (strictly verified only, no PII)
router.get('/public', getPublicVerifiedIncidents);

// Authenticated routes
router.use(protect);

router.get('/my-reports', getMyReports);
router.get('/nearby', getNearbyIncidents);
router.get('/', getIncidents);
router.post(
  '/',
  uploadIncidentImages.array('images', 4),
  validate(createIncidentSchema),
  createIncident
);
router.get('/:id', getIncidentById);
router.patch(
  '/:id/status',
  authorize('admin'),
  validate(updateIncidentStatusSchema),
  updateIncidentStatus
);

export default router;
