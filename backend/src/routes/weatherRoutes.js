import { Router } from 'express';
import { getCurrentWeather, getWeatherHistory } from '../controllers/weatherController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.get('/', protect, getCurrentWeather);
router.get('/history', protect, getWeatherHistory);

export default router;
