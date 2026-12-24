import { Router } from 'express';
import {
  getRiskAssessments,
  runRiskEvaluation,
  runAiRiskAnalyst,
  getRiskAlerts,
  acknowledgeRiskAlert,
  dismissRiskAlert,
} from '../controllers/riskController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.get('/assessments', getRiskAssessments);
router.post('/evaluate', authorize('admin'), runRiskEvaluation);
router.post('/ai-analyst', authorize('admin'), runAiRiskAnalyst);
router.get('/alerts', authorize('admin'), getRiskAlerts);
router.post('/alerts/:id/acknowledge', authorize('admin'), acknowledgeRiskAlert);
router.post('/alerts/:id/dismiss', authorize('admin'), dismissRiskAlert);

export default router;
