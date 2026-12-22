import { RiskAssessment } from '../models/RiskAssessment.js';
import { evaluateCivicRiskClusters } from '../services/riskIntelligenceService.js';

export const getRiskAssessments = async (req, res, next) => {
  try {
    const days = Number(req.query.days) || 7;
    const includeDemo = req.query.includeDemo !== 'false';
    const filter = { timeWindowDays: days };
    if (!includeDemo) filter.includesDemoData = false;

    let clusters = await RiskAssessment.find(filter).sort({ riskScore: -1 }).limit(30);
    if (clusters.length === 0) {
      const live = await evaluateCivicRiskClusters({ timeWindowDays: days, includeDemo, persist: true });
      clusters = live.clusters;
    }

    res.json({
      success: true,
      timeWindowDays: days,
      includeDemo,
      clusters,
      disclaimer:
        'Statistical risk indicators combine stored reports and available weather observations. NOT a confirmed disaster prediction or official evacuation alert.',
    });
  } catch (err) {
    next(err);
  }
};

export const runRiskEvaluation = async (req, res, next) => {
  try {
    const days = Number(req.body?.days || req.query.days) || 7;
    const includeDemo = req.body?.includeDemo !== false;
    const result = await evaluateCivicRiskClusters({ timeWindowDays: days, includeDemo, persist: true });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};
