import mongoose from 'mongoose';

export const RISK_ALERT_SEVERITIES = ['Low', 'Moderate', 'High', 'Critical'];
export const RISK_ALERT_STATUSES = ['active', 'acknowledged', 'dismissed'];

const riskAlertSchema = new mongoose.Schema(
  {
    alertId: { type: String, required: true, unique: true, index: true },
    triggerKey: { type: String, required: true, index: true },
    triggerReason: { type: String, required: true },
    ruleCode: {
      type: String,
      enum: [
        'CLUSTER_CONCENTRATION',
        'CRITICAL_UNASSIGNED',
        'HISTORICAL_SPIKE',
        'REPEATED_CRITICAL',
      ],
      required: true,
    },
    areaLabel: { type: String, required: true },
    category: { type: String, default: 'Multiple' },
    severity: { type: String, enum: RISK_ALERT_SEVERITIES, required: true, index: true },
    supportingReportIds: { type: [String], default: [] },
    supportingIncidentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Incident' }],
    status: { type: String, enum: RISK_ALERT_STATUSES, default: 'active', index: true },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    acknowledgedAt: { type: Date, default: null },
    dismissedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    dismissedAt: { type: Date, default: null },
    dismissalReason: { type: String, default: '' },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    includesDemoData: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

riskAlertSchema.index({ status: 1, createdAt: -1 });

export const RiskAlert = mongoose.model('RiskAlert', riskAlertSchema);
