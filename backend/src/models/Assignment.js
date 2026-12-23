import mongoose from 'mongoose';

export const ASSIGNMENT_STATUSES = [
  'pending',
  'accepted',
  'declined',
  'in_progress',
  'arrived',
  'completed',
  'reassigned',
];

const assignmentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    volunteerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    taskType: {
      type: String,
      default: 'Community Support & Situation Assessment',
    },
    status: {
      type: String,
      enum: ASSIGNMENT_STATUSES,
      default: 'pending',
      index: true,
    },
    notes: {
      type: String,
      default: '',
    },
    volunteerNotes: {
      type: String,
      default: '',
    },
    declineReason: {
      type: String,
      default: '',
    },
    resolutionSummary: {
      type: String,
      default: '',
    },
    reassignedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null,
    },
    reassignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null,
    },
    reassignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reassignReason: {
      type: String,
      default: '',
    },
    safetyWarning: {
      type: String,
      default:
        'Only perform safe, non-hazardous community assistance (observation, guidance, relief coordination). Do not attempt dangerous rescue, firefighting, or live-wire handling. Contact official emergency services if life safety is at risk.',
    },
    assignedAt: {
      type: Date,
      default: Date.now,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    arrivedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

assignmentSchema.index({ volunteerId: 1, status: 1 });
assignmentSchema.index({ incidentId: 1, volunteerId: 1 });

export const Assignment = mongoose.model('Assignment', assignmentSchema);
