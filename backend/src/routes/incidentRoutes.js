import { Router } from 'express';
import {
  createIncident,
  getIncidents,
  getPublicVerifiedIncidents,
  getMyReports,
  getNearbyIncidents,
  getIncidentById,
  updateIncidentStatus,
  addAdditionalEvidence,
  getRecommendedResources,
} from '../controllers/incidentController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadIncidentMedia, uploadIncidentImages } from '../middleware/upload.js';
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
  uploadIncidentMedia.array('images', 5),
  validate(createIncidentSchema),
  createIncident
);
router.post('/:id/evidence', uploadIncidentImages.array('images', 4), addAdditionalEvidence);
router.get('/:id/resources', getRecommendedResources);
router.get('/:id', getIncidentById);
router.patch(
  '/:id/status',
  authorize('admin'),
  validate(updateIncidentStatusSchema),
  updateIncidentStatus
);

export default router;
