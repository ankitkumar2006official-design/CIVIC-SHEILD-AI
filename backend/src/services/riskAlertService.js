import crypto from 'crypto';
import { Incident } from '../models/Incident.js';
import { RiskAlert } from '../models/RiskAlert.js';
import { emitToAdmins } from './notificationService.js';

const makeAlertId = () => `RA-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

/**
 * Generates deduplicated administrative risk alerts from deterministic rules.
 * Never creates duplicate alerts for the same unresolved triggerKey.
 */
export const syncRiskAlertsFromClusters = async ({ clusters = [], includeDemo = true } = {}) => {
  const created = [];
  const candidates = [];

  for (const cl of clusters) {
    // Rule 1: Multiple incidents in the same geographic cluster
    if (cl.reportCount >= 2) {
      candidates.push({
        triggerKey: `CLUSTER|${cl.clusterKey}`,
        ruleCode: 'CLUSTER_CONCENTRATION',
        triggerReason: `${cl.reportCount} ${cl.category} reports (${cl.verifiedCount} verified) clustered near ${cl.areaLabel}.`,
        areaLabel: cl.areaLabel,
        category: cl.category,
        severity: cl.riskLevel === 'Critical' ? 'Critical' : cl.riskLevel === 'High' ? 'High' : 'Moderate',
        supportingReportIds: cl.contributingReportIds,
        includesDemoData: cl.includesDemoData,
      });
    }
    // Rule 2: Significant historical spike
    if (cl.historicalComparison?.changePercent !== null && cl.historicalComparison?.changePercent >= 100 && cl.reportCount >= 2) {
      candidates.push({
        triggerKey: `SPIKE|${cl.clusterKey}`,
        ruleCode: 'HISTORICAL_SPIKE',
        triggerReason: `+${cl.historicalComparison.changePercent}% increase vs prior ${cl.timeWindowDays}-day baseline near ${cl.areaLabel}.`,
        areaLabel: cl.areaLabel,
        category: cl.category,
        severity: cl.verifiedCount >= 1 ? 'High' : 'Moderate',
        supportingReportIds: cl.contributingReportIds,
        includesDemoData: cl.includesDemoData,
      });
    }
  }

  // Rule 3: Critical incidents remaining unassigned
  const scope = includeDemo ? {} : { isDemo: false };
  const unassignedCrit = await Incident.find({
    ...scope,
    severity: 'Critical',
    incidentStatus: { $nin: ['Resolved', 'Rejected'] },
    'assignedVolunteers.0': { $exists: false },
  })
    .select('_id reportId title category address isDemo')
    .lean();

  for (const inc of unassignedCrit) {
    candidates.push({
      triggerKey: `CRIT_UNASSIGNED|${inc.reportId}`,
      ruleCode: 'CRITICAL_UNASSIGNED',
      triggerReason: `Critical report ${inc.reportId} ("${inc.title}") has no responder assigned yet.`,
      areaLabel: inc.address || 'Location unspecified',
      category: inc.category,
      severity: 'Critical',
      supportingReportIds: [inc.reportId],
      supportingIncidentIds: [inc._id],
      includesDemoData: Boolean(inc.isDemo),
    });
  }

  for (const cand of candidates) {
    // Prevent duplicate unresolved alerts for the exact same condition
    const existing = await RiskAlert.findOne({
      triggerKey: cand.triggerKey,
      status: { $in: ['active', 'acknowledged'] },
    });
    if (existing) continue;

    const alert = await RiskAlert.create({
      alertId: makeAlertId(),
      ...cand,
      status: 'active',
    });
    created.push(alert);

    emitToAdmins('risk:alert', {
      alertId: alert.alertId,
      ruleCode: alert.ruleCode,
      severity: alert.severity,
      areaLabel: alert.areaLabel,
      triggerReason: alert.triggerReason,
    });
  }

  return created;
};
