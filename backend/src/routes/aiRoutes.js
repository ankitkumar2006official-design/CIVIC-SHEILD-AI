import { Router } from 'express';
import {
  getStatus,
  analyzeIncident,
  detectDuplicates,
  adminAssistant,
} from '../controllers/aiController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  aiAnalyzeSchema,
  aiDuplicateSchema,
  aiAssistantSchema,
} from '../validators/schemas.js';

const router = Router();

router.get('/status', getStatus);

router.post('/analyze-incident', protect, validate(aiAnalyzeSchema), analyzeIncident);
router.post('/detect-duplicates', protect, validate(aiDuplicateSchema), detectDuplicates);
router.post(
  '/assistant',
  protect,
  authorize('admin'),
  validate(aiAssistantSchema),
  adminAssistant
);

export default router;
