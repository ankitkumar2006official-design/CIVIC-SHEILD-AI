import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  getStatus,
  analyzeIncident,
  detectDuplicates,
  adminAssistant,
  generateSituationReport,
  civicKnowledgeAssistant,
} from '../controllers/aiController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  aiAnalyzeSchema,
  aiDuplicateSchema,
  aiAssistantSchema,
} from '../validators/schemas.js';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'AI request rate limit reached. Please wait a moment before retrying.' },
});

router.get('/status', getStatus);

router.post('/analyze-incident', protect, aiLimiter, validate(aiAnalyzeSchema), analyzeIncident);
router.post(
  '/detect-duplicates',
  protect,
  authorize('admin'),
  aiLimiter,
  validate(aiDuplicateSchema),
  detectDuplicates
);
router.post('/civic-assistant', protect, aiLimiter, civicKnowledgeAssistant);
router.post(
  '/situation-report',
  protect,
  authorize('admin'),
  aiLimiter,
  generateSituationReport
);
router.post(
  '/assistant',
  protect,
  authorize('admin'),
  aiLimiter,
  validate(aiAssistantSchema),
  adminAssistant
);

export default router;
