import { RiskAssessment } from '../models/RiskAssessment.js';
import { RiskAlert } from '../models/RiskAlert.js';
import { WeatherReport } from '../models/WeatherReport.js';
import { evaluateCivicRiskClusters } from '../services/riskIntelligenceService.js';
import { syncRiskAlertsFromClusters } from '../services/riskAlertService.js';
import { analyzeCivicRiskWithAI } from '../services/groqService.js';
import { recordAuditLog } from '../services/auditService.js';
import { emitToAdmins } from '../services/notificationService.js';

// Lightweight in-memory analytics cache (30s TTL) to reduce redundant MongoDB aggregations
const cache = new Map();
const CACHE_TTL_MS = 30_000;

const getCached = (key) => {
  const entry = cache.get(key);
  if (!entry || Date.now() - entry.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.data;
};

export const getRiskAssessments = async (req, res, next) => {
  try {
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 7));
    const includeDemo = req.query.includeDemo !== 'false';
    const category = String(req.query.category || '').trim();
    const severity = String(req.query.severity || '').trim();

    const cacheKey = `${days}|${includeDemo}|${category}|${severity}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json({ success: true, cached: true, ...cached });

    const filter = { timeWindowDays: days };
    if (!includeDemo) filter.includesDemoData = false;
    if (category) filter.category = category;
    if (severity) filter.riskLevel = severity;

    let clusters = await RiskAssessment.find(filter).sort({ riskScore: -1 }).limit(40).lean();
    if (clusters.length === 0 && !category && !severity) {
      const live = await evaluateCivicRiskClusters({ timeWindowDays: days, includeDemo, persist: true });
      clusters = live.clusters;
      await syncRiskAlertsFromClusters({ clusters, includeDemo });
    }

    const payload = {
      algorithm: 'DBSCAN (Haversine, eps=1.5km, minPts=1)',
      timeWindowDays: days,
      includeDemo,
      clusters,
      disclaimer:
        'Statistical risk indicators combine stored reports and available weather observations. NOT a scientifically validated disaster probability or official warning.',
    };
    cache.set(cacheKey, { at: Date.now(), data: payload });
    res.json({ success: true, cached: false, ...payload });
  } catch (err) {
    next(err);
  }
};

export const runRiskEvaluation = async (req, res, next) => {
  try {
    const days = Math.min(90, Math.max(1, Number(req.body?.days || req.query.days) || 7));
    const epsKm = Math.min(10, Math.max(0.2, Number(req.body?.epsKm) || 1.5));
    const includeDemo = req.body?.includeDemo !== false;

    const result = await evaluateCivicRiskClusters({ timeWindowDays: days, epsKm, includeDemo, persist: true });
    const newAlerts = await syncRiskAlertsFromClusters({ clusters: result.clusters, includeDemo });
    cache.clear();

    await recordAuditLog({
      admin: req.user,
      action: 'RISK_EVALUATION_RUN',
      details: { days, epsKm, clusterCount: result.clusters.length, newAlertsCount: newAlerts.length },
      isDemo: includeDemo,
    });

    res.json({
      success: true,
      ...result,
      newAlertsCount: newAlerts.length,
    });
  } catch (err) {
    next(err);
  }
};

export const runAiRiskAnalyst = async (req, res, next) => {
  try {
    const days = Math.min(90, Math.max(1, Number(req.body?.days) || 7));
    const includeDemo = req.body?.includeDemo !== false;

    const [clusters, latestWeather] = await Promise.all([
      RiskAssessment.find({
        timeWindowDays: days,
        ...(includeDemo ? {} : { includesDemoData: false }),
      })
        .sort({ riskScore: -1 })
        .limit(15)
        .lean(),
      WeatherReport.findOne().sort({ createdAt: -1 }).lean(),
    ]);

    const analysis = await analyzeCivicRiskWithAI({ clusters, weather: latestWeather, timeWindowDays: days });

    await recordAuditLog({
      admin: req.user,
      action: 'AI_RISK_ANALYSIS_GENERATED',
      details: { provider: analysis.provider, model: analysis.model, days, clusterCount: clusters.length },
      isDemo: includeDemo,
    });

    res.json({ success: true, analysis });
  } catch (err) {
    next(err);
  }
};

export const getRiskAlerts = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.includeDemo === 'false') filter.includesDemoData = false;

    const alerts = await RiskAlert.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('departmentId', 'name code')
      .lean();

    res.json({ success: true, alerts });
  } catch (err) {
    next(err);
  }
};

export const acknowledgeRiskAlert = async (req, res, next) => {
  try {
    const alert = await RiskAlert.findById(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Risk alert not found.' });

    alert.status = 'acknowledged';
    alert.acknowledgedBy = req.user._id;
    alert.acknowledgedAt = new Date();
    if (req.body?.departmentId) alert.departmentId = req.body.departmentId;
    await alert.save();

    await recordAuditLog({
      admin: req.user,
      action: 'RISK_ALERT_ACKNOWLEDGED',
      details: { alertId: alert.alertId, ruleCode: alert.ruleCode },
      isDemo: alert.includesDemoData,
    });

    emitToAdmins('risk:alert_updated', { alertId: alert.alertId, status: alert.status });
    res.json({ success: true, message: 'Risk alert acknowledged.', alert });
  } catch (err) {
    next(err);
  }
};

export const dismissRiskAlert = async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (!reason || reason.length < 4) {
      return res.status(400).json({
        success: false,
        message: 'A dismissal reason (min 4 characters) is mandatory.',
      });
    }
    const alert = await RiskAlert.findById(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Risk alert not found.' });

    alert.status = 'dismissed';
    alert.dismissedBy = req.user._id;
    alert.dismissedAt = new Date();
    alert.dismissalReason = reason;
    await alert.save();

    await recordAuditLog({
      admin: req.user,
      action: 'RISK_ALERT_DISMISSED',
      details: { alertId: alert.alertId, reason },
      isDemo: alert.includesDemoData,
    });

    emitToAdmins('risk:alert_updated', { alertId: alert.alertId, status: alert.status });
    res.json({ success: true, message: 'Risk alert dismissed.', alert });
  } catch (err) {
    next(err);
  }
};
