import { Router } from 'express';
import { getRiskAssessments, runRiskEvaluation } from '../controllers/riskController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.get('/assessments', getRiskAssessments);
router.post('/evaluate', authorize('admin'), runRiskEvaluation);

export default router;
