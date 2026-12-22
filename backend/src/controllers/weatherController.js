import { fetchAndStoreWeather } from '../services/weatherService.js';
import { WeatherReport } from '../models/WeatherReport.js';
import { Incident } from '../models/Incident.js';

export const getCurrentWeather = async (req, res, next) => {
  try {
    const lat = Number(req.query.lat ?? 28.6139);
    const lng = Number(req.query.lng ?? 77.209);
    const label = String(req.query.label || '').trim().slice(0, 120);

    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ success: false, message: 'Valid lat and lng are required.' });
    }

    const result = await fetchAndStoreWeather({
      latitude: lat,
      longitude: lng,
      locationLabel: label,
      userId: req.user?._id || null,
    });

    const recentFloodCount = await Incident.countDocuments({
      category: 'Flood',
      createdAt: { $gte: new Date(Date.now() - 48 * 3600 * 1000) },
    });

    res.json({
      success: true,
      ...result,
      correlation: {
        floodReportsLast48h: recentFloodCount,
        note: 'Count reflects stored CivicShield reports only and does not prove meteorological causation.',
      },
    });
  } catch (err) {
    res.status(502).json({
      success: false,
      message: 'Live weather provider is temporarily unavailable.',
      detail: err.message,
    });
  }
};

export const getWeatherHistory = async (_req, res, next) => {
  try {
    const history = await WeatherReport.find().sort({ createdAt: -1 }).limit(12);
    res.json({ success: true, history });
  } catch (err) {
    next(err);
  }
};
