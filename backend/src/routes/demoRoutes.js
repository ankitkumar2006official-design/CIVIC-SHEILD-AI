import { Router } from 'express';
import { getDemoInfo, resetDemoData } from '../controllers/demoController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/info', getDemoInfo);
router.post('/reset', protect, authorize('admin'), resetDemoData);

export default router;
