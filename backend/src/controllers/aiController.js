import { Incident } from '../models/Incident.js';
import { User } from '../models/User.js';
import { Assignment } from '../models/Assignment.js';
import {
  analyzeIncidentWithAI,
  answerAdminAssistantQuestion,
  getAiStatus,
} from '../services/groqService.js';
import { detectPotentialDuplicates } from '../services/duplicateService.js';

export const getStatus = (_req, res) => {
  res.json({
    success: true,
    ai: getAiStatus(),
  });
};

export const analyzeIncident = async (req, res, next) => {
  try {
    const { title, description, category, address } = req.body;
    const analysis = await analyzeIncidentWithAI({
      title,
      description,
      categoryHint: category,
      address,
    });

    res.json({
      success: true,
      analysis: {
        ...analysis,
        disclaimer:
          'AI-generated preliminary assessment. Confidence reflects classification certainty, not real-world severity. Requires human verification.',
      },
    });
  } catch (err) {
    next(err);
  }
};

export const detectDuplicates = async (req, res, next) => {
  try {
    const { incidentId, title, description, category, latitude, longitude, isDemo } = req.body;
    const coordinates =
      typeof latitude === 'number' && typeof longitude === 'number'
        ? [longitude, latitude]
        : null;

    const matches = await detectPotentialDuplicates({
      excludeId: incidentId || null,
      title,
      description,
      category,
      coordinates,
      isDemo: Boolean(isDemo),
    });

    res.json({
      success: true,
      matches,
      note: 'Potential duplicates are linked for administrator review and never automatically deleted.',
    });
  } catch (err) {
    next(err);
  }
};

export const adminAssistant = async (req, res, next) => {
  try {
    const { question, includeDemo = true } = req.body;
    const scopeFilter = includeDemo ? {} : { isDemo: false };

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      total,
      demoCount,
      pendingVerification,
      critical,
      high,
      resolved,
      volunteers,
      availableVolunteers,
      pendingAssignments,
      activeAssignments,
      todayIncidents,
      awaitingVerification,
      topAreasAgg,
      topCategoriesAgg,
      suspiciousCount,
    ] = await Promise.all([
      Incident.countDocuments(scopeFilter),
      Incident.countDocuments({ isDemo: true }),
      Incident.countDocuments({ ...scopeFilter, verificationStatus: 'Pending' }),
      Incident.countDocuments({ ...scopeFilter, severity: 'Critical', incidentStatus: { $nin: ['Resolved', 'Rejected'] } }),
      Incident.countDocuments({ ...scopeFilter, severity: 'High', incidentStatus: { $nin: ['Resolved', 'Rejected'] } }),
      Incident.countDocuments({ ...scopeFilter, incidentStatus: 'Resolved' }),
      User.countDocuments({ role: 'volunteer', isActive: true }),
      User.countDocuments({ role: 'volunteer', isActive: true, availability: 'available' }),
      Assignment.countDocuments({ ...scopeFilter, status: 'pending' }),
      Assignment.countDocuments({ ...scopeFilter, status: { $in: ['accepted', 'in_progress'] } }),
      Incident.find({ ...scopeFilter, createdAt: { $gte: startOfToday } })
        .sort({ createdAt: -1 })
        .limit(15)
        .select('reportId title category severity verificationStatus incidentStatus address isDemo createdAt'),
      Incident.find({ ...scopeFilter, verificationStatus: 'Pending' })
        .sort({ createdAt: -1 })
        .limit(12)
        .select('reportId title category severity address isDemo createdAt'),
      Incident.aggregate([
        { $match: scopeFilter },
        {
          $group: {
            _id: { $cond: [{ $eq: ['$address', ''] }, 'Unspecified location', '$address'] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 6 },
        { $project: { _id: 0, area: '$_id', count: 1 } },
      ]),
      Incident.aggregate([
        { $match: scopeFilter },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, category: '$_id', count: 1 } },
      ]),
      Incident.countDocuments({ ...scopeFilter, 'suspiciousFlags.0': { $exists: true } }),
    ]);

    const contextData = {
      dataScope: includeDemo ? 'all_records_including_demo' : 'real_records_only',
      queriedAt: new Date().toISOString(),
      totals: {
        total,
        demoCount: includeDemo ? demoCount : 0,
        pendingVerification,
        critical,
        high,
        resolved,
        volunteers,
        availableVolunteers,
      },
      pendingAssignments,
      activeAssignments,
      todayIncidents,
      awaitingVerification,
      topAreas: topAreasAgg,
      topHazards: topCategoriesAgg,
      flaggedForReviewCount: suspiciousCount,
    };

    const result = await answerAdminAssistantQuestion({ question, contextData });

    res.json({
      success: true,
      ...result,
      groundedMetrics: {
        total,
        pendingVerification,
        critical,
        high,
        resolved,
        pendingAssignments,
      },
    });
  } catch (err) {
    next(err);
  }
};
