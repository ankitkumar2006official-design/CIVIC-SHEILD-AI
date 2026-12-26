import mongoose from 'mongoose';

export const INCIDENT_CATEGORIES = [
  'Flood',
  'Fire',
  'Road accident',
  'Road blockage',
  'Medical emergency',
  'Infrastructure damage',
  'Fallen tree',
  'Other',
];

export const SEVERITY_LEVELS = ['Critical', 'High', 'Medium', 'Low'];

export const VERIFICATION_STATUSES = ['Pending', 'Verified', 'Rejected'];

export const INCIDENT_STATUSES = [
  'Submitted',
  'Under Review',
  'Verified',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

const relatedReportSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
    },
    reportId: { type: String, required: true },
    similarityScore: { type: Number, min: 0, max: 1, required: true },
    distanceMeters: { type: Number, default: null },
    timeDiffMinutes: { type: Number, default: null },
    matchingCharacteristics: { type: [String], default: [] },
    reason: { type: String, default: '' },
    detectionSource: {
      type: String,
      enum: ['groq', 'heuristic'],
      default: 'heuristic',
    },
    reviewStatus: {
      type: String,
      enum: ['pending_review', 'confirmed_duplicate', 'not_duplicate'],
      default: 'pending_review',
    },
    reviewReason: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { _id: false }
);

const aiHistoryEntrySchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: [
        'classification',
        'reanalysis',
        'duplicate_check',
        'evidence_analysis',
        'clarification_questions',
        'priority_evaluation',
        'response_plan',
      ],
      required: true,
    },
    provider: {
      type: String,
      enum: ['groq', 'fallback_rules', 'hybrid', 'none', 'unavailable'],
      default: 'unavailable',
    },
    model: { type: String, default: '' },
    analysisVersion: { type: String, default: '2.0' },
    suggestedCategory: { type: String, default: '' },
    suggestedSeverity: { type: String, default: '' },
    suggestedPriority: { type: String, default: '' },
    confidence: { type: Number, min: 0, max: 1, default: null },
    summary: { type: String, default: '' },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: 'system' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const evidenceRequestSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, maxlength: 500 },
    reason: { type: String, default: '', maxlength: 300 },
    deadline: { type: Date, default: null },
    status: {
      type: String,
      enum: ['pending', 'answered', 'closed'],
      default: 'pending',
    },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requestedByName: { type: String, default: 'Administrator' },
    requestedAt: { type: Date, default: Date.now },
    citizenReply: { type: String, default: '', maxlength: 1500 },
    repliedAt: { type: Date, default: null },
    attachmentUrls: { type: [String], default: [] },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    reportId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    language: {
      type: String,
      enum: ['en', 'hi', 'hinglish', 'mixed', 'unknown'],
      default: 'unknown',
    },
    category: {
      type: String,
      enum: INCIDENT_CATEGORIES,
      required: true,
      index: true,
    },
    coordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        // [longitude, latitude] — ONLY stored if provided by user/GPS
        type: [Number],
        validate: {
          validator: function (val) {
            if (!val || val.length === 0) return true;
            return (
              val.length === 2 &&
              typeof val[0] === 'number' &&
              typeof val[1] === 'number' &&
              val[0] >= -180 &&
              val[0] <= 180 &&
              val[1] >= -90 &&
              val[1] <= 90
            );
          },
          message: 'Coordinates must be valid [longitude, latitude] pair.',
        },
      },
    },
    coordinateSource: {
      type: String,
      enum: ['gps', 'map_picker', 'none'],
      default: 'none',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    contactDetails: {
      type: String,
      trim: true,
      default: '',
    },
    imageUrls: {
      type: [String],
      default: [],
    },
    videoUrls: {
      type: [String],
      default: [],
    },
    mediaIntegrity: {
      type: [
        {
          url: { type: String, required: true },
          sha256: { type: String, required: true },
          mimeType: { type: String, default: '' },
          sizeBytes: { type: Number, default: 0 },
          recordedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    isSos: {
      type: Boolean,
      default: false,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    mergedInto: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
      index: true,
    },
    mergedReports: [
      {
        incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident' },
        reportId: { type: String },
        mergedAt: { type: Date, default: Date.now },
        mergedBy: { type: String, default: '' },
      },
    ],
    // Active severity shown across dashboards (starts from AI preliminary severity, overridable by admin)
    severity: {
      type: String,
      enum: SEVERITY_LEVELS,
      default: 'Medium',
      index: true,
    },
    severitySource: {
      type: String,
      enum: ['ai_preliminary', 'admin_verified'],
      default: 'ai_preliminary',
    },
    // Distinct AI-generated assessment block (never conflated with verified facts)
    aiAnalysis: {
      category: { type: String, enum: INCIDENT_CATEGORIES, default: null },
      subcategory: { type: String, default: '' },
      severity: { type: String, enum: SEVERITY_LEVELS, default: null },
      confidence: { type: Number, min: 0, max: 1, default: null },
      summary: { type: String, default: '' },
      translatedSummary: { type: String, default: '' },
      detectedLanguage: { type: String, default: 'en' },
      urgencyIndicators: { type: [String], default: [] },
      locationEntities: { type: [String], default: [] },
      peopleAffectedEstimate: { type: String, default: '' },
      potentialHazards: { type: [String], default: [] },
      recommendedDepartment: { type: String, default: '' },
      suggestedPriority: {
        type: String,
        enum: ['P1 - Immediate', 'P2 - Urgent', 'P3 - Standard', 'P4 - Routine'],
        default: 'P3 - Standard',
      },
      assistanceRequired: { type: [String], default: [] },
      keywords: { type: [String], default: [] },
      explanation: { type: String, default: '' },
      missingInfo: { type: [String], default: [] },
      verificationPriority: {
        type: String,
        enum: ['Urgent', 'High', 'Standard', 'Low'],
        default: 'Standard',
      },
      recommendedSkills: { type: [String], default: [] },
      visionSupported: { type: Boolean, default: false },
      visionNote: { type: String, default: '' },
      requiresHumanVerification: { type: Boolean, default: true },
      provider: {
        type: String,
        enum: ['groq', 'fallback_rules', 'unavailable'],
        default: 'unavailable',
      },
      model: { type: String, default: '' },
      analysisVersion: { type: String, default: '2.0' },
      fallbackReason: { type: String, default: '' },
      analyzedAt: { type: Date, default: null },
      disclaimer: {
        type: String,
        default:
          'AI-generated preliminary assessment. Not a verified emergency confirmation or dispatch notice.',
      },
    },
    priorityRecommendation: {
      suggestedPriority: { type: String, default: 'P3 - Standard' },
      citizenReportedCategory: { type: String, default: '' },
      adminApprovedPriority: { type: String, default: null },
      safetyFloorApplied: { type: Boolean, default: false },
      reasons: { type: [String], default: [] },
      supportingFacts: { type: [String], default: [] },
      missingInformation: { type: [String], default: [] },
      uncertainty: { type: String, default: '' },
      recommendedNextAction: { type: String, default: '' },
      evaluatedAt: { type: Date, default: null },
    },
    approvedPriority: {
      type: String,
      enum: ['P1 - Immediate', 'P2 - Urgent', 'P3 - Standard', 'P4 - Routine', null],
      default: null,
    },
    evidenceAnalysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    latestResponsePlan: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    aiAnalysisHistory: {
      type: [aiHistoryEntrySchema],
      default: [],
    },
    evidenceRequests: {
      type: [evidenceRequestSchema],
      default: [],
    },
    aiConfidence: {
      type: Number,
      min: 0,
      max: 1,
      default: null,
    },
    aiSummary: {
      type: String,
      default: '',
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'Pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    incidentStatus: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Submitted',
      index: true,
    },
    adminNotes: {
      type: [
        {
          note: { type: String, required: true },
          author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          authorName: { type: String, default: '' },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedVolunteers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    relatedReports: {
      type: [relatedReportSchema],
      default: [],
    },
    suspiciousFlags: {
      type: [
        {
          code: { type: String, required: true },
          message: { type: String, required: true },
          severity: { type: String, enum: ['info', 'review'], default: 'review' },
          flaggedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    timeline: {
      type: [
        {
          event: { type: String, required: true },
          detail: { type: String, default: '' },
          actorName: { type: String, default: 'System' },
          actorRole: { type: String, default: 'system' },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    evidenceSubmissions: {
      type: [
        {
          note: { type: String, default: '' },
          imageUrls: { type: [String], default: [] },
          submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          submittedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    demoScenarioTag: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Geospatial index (sparse so documents without coordinates are still valid)
incidentSchema.index({ coordinates: '2dsphere' }, { sparse: true });
incidentSchema.index({ category: 1, createdAt: -1 });
incidentSchema.index({ verificationStatus: 1, incidentStatus: 1 });
// Use a non-colliding language_override so doc.language ('en' | 'hi' | 'mixed' | 'unknown')
// does not trigger MongoDB's "language override unsupported: hi" error on Hindi reports.
incidentSchema.index(
  { title: 'text', description: 'text', address: 'text' },
  { default_language: 'none', language_override: 'textIndexLanguage' }
);

export const Incident = mongoose.model('Incident', incidentSchema);
