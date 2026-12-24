import mongoose from 'mongoose';

export const RISK_LEVELS = ['Low', 'Moderate', 'High', 'Critical'];

const riskAssessmentSchema = new mongoose.Schema(
  {
    clusterKey: { type: String, required: true, index: true },
    clusterId: { type: String, default: '' },
    areaLabel: { type: String, required: true },
    category: { type: String, required: true, index: true },
    categories: { type: [String], default: [] },
    riskCategoryLabel: { type: String, required: true },
    riskLevel: { type: String, enum: RISK_LEVELS, required: true, index: true },
    riskScore: { type: Number, min: 0, max: 100, required: true },
    severityDistribution: {
      Critical: { type: Number, default: 0 },
      High: { type: Number, default: 0 },
      Medium: { type: Number, default: 0 },
      Low: { type: Number, default: 0 },
    },
    firstReportedAt: { type: Date, default: null },
    lastReportedAt: { type: Date, default: null },
    dataSufficiency: { type: String, enum: ['Low', 'Moderate', 'Good'], default: 'Low' },
    historicalComparison: {
      priorPeriodCount: { type: Number, default: 0 },
      changePercent: { type: Number, default: null },
      note: { type: String, default: '' },
    },
    scoringFactors: {
      type: [
        {
          factor: { type: String },
          points: { type: Number },
          detail: { type: String },
        },
      ],
      default: [],
    },
    centerCoordinates: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: undefined }, // [lng, lat]
    },
    timeWindowDays: { type: Number, default: 7 },
    reportCount: { type: Number, required: true },
    verifiedCount: { type: Number, default: 0 },
    unverifiedCount: { type: Number, default: 0 },
    contributingReportIds: { type: [String], default: [] },
    weatherContext: {
      precipitationMm: { type: Number, default: null },
      riskLevel: { type: String, default: 'Unavailable' },
      source: { type: String, default: '' },
      observedAt: { type: Date, default: null },
    },
    explanation: {
      whatDetected: { type: String, required: true },
      whyLevel: { type: String, required: true },
      missingInfo: { type: [String], default: [] },
      uncertaintyNote: { type: String, default: '' },
    },
    reliabilityScore: { type: Number, min: 0, max: 1, required: true },
    includesDemoData: { type: Boolean, default: false, index: true },
    evaluatedAt: { type: Date, default: Date.now, index: true },
    disclaimer: {
      type: String,
      default:
        'Statistical risk indicator based on stored reports and available weather observations. NOT a confirmed disaster prediction or official evacuation alert.',
    },
  },
  { timestamps: true }
);

riskAssessmentSchema.index({ centerCoordinates: '2dsphere' }, { sparse: true });
riskAssessmentSchema.index({ riskScore: -1, evaluatedAt: -1 });

export const RiskAssessment = mongoose.model('RiskAssessment', riskAssessmentSchema);
