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

export const generateSituationReport = async (req, res, next) => {
  try {
    const includeDemo = req.body?.includeDemo !== false;
    const scope = includeDemo ? {} : { isDemo: false };
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [total, todayCount, pendingCount, criticalDocs, resolvedCount, pendingAssign, byCat] =
      await Promise.all([
        Incident.countDocuments(scope),
        Incident.countDocuments({ ...scope, createdAt: { $gte: startOfToday } }),
        Incident.countDocuments({ ...scope, verificationStatus: 'Pending' }),
        Incident.find({ ...scope, severity: 'Critical', incidentStatus: { $nin: ['Resolved', 'Rejected'] } })
          .select('reportId title category verificationStatus address isDemo')
          .limit(5)
          .lean(),
        Incident.countDocuments({ ...scope, incidentStatus: 'Resolved' }),
        Assignment.countDocuments({ ...scope, status: 'pending' }),
        Incident.aggregate([
          { $match: scope },
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 4 },
        ]),
      ]);

    const question =
      'Generate a concise executive Daily Situation Report (SITREP) with sections: Operational Snapshot, Active Critical Items, Top Hazard Categories, and Recommended Administrator Focus. Use ONLY the provided snapshot numbers.';

    const contextData = {
      dataScope: includeDemo ? 'includes_simulated_demo_records' : 'real_records_only',
      generatedFor: new Date().toISOString(),
      totals: { total, demoCount: includeDemo ? await Incident.countDocuments({ isDemo: true }) : 0, pendingVerification: pendingCount, critical: criticalDocs.length, high: await Incident.countDocuments({ ...scope, severity: 'High', incidentStatus: { $nin: ['Resolved', 'Rejected'] } }), resolved: resolvedCount, volunteers: await User.countDocuments({ role: { $in: ['volunteer', 'responder'] }, isActive: true }), availableVolunteers: await User.countDocuments({ role: { $in: ['volunteer', 'responder'] }, isActive: true, availability: 'available' }) },
      pendingAssignments: pendingAssign,
      activeAssignments: await Assignment.countDocuments({ ...scope, status: { $in: ['accepted', 'in_progress'] } }),
      todayIncidents: await Incident.find({ ...scope, createdAt: { $gte: startOfToday } }).select('reportId title category severity verificationStatus isDemo').limit(10).lean(),
      awaitingVerification: await Incident.find({ ...scope, verificationStatus: 'Pending' }).select('reportId title category severity isDemo').limit(10).lean(),
      topAreas: [],
      topHazards: byCat.map((c) => ({ category: c._id, count: c.count })),
      criticalItems: criticalDocs,
    };

    const result = await answerAdminAssistantQuestion({ question, contextData });
    res.json({
      success: true,
      sitrep: result.answer,
      provider: result.provider,
      model: result.model,
      generatedAt: result.generatedAt,
      metrics: { total, todayCount, pendingCount, criticalCount: criticalDocs.length, resolvedCount, pendingAssign },
    });
  } catch (err) {
    next(err);
  }
};

const KNOWLEDGE_BASE = [
  {
    match: /flood|waterlog|rain|बाढ़|जलभराव/i,
    title: 'Flood & Waterlogging Safety',
    answer:
      'General preparedness: avoid walking or driving through standing or moving water, stay away from submerged electrical poles and open drains, and move essential documents above floor level. For immediate danger call official helpline 112. To report on CivicShield AI, open "Report Emergency", select Flood, and attach a photo/GPS if safe.',
  },
  {
    match: /fire|smoke|आग|धुआं/i,
    title: 'Fire & Smoke Safety',
    answer:
      'General preparedness: dial official Fire Service (101 or 112) FIRST. Stay low under smoke, evacuate via stairs (never elevators), and keep bystanders away. After reaching safety, submit a Fire report on CivicShield AI for community awareness.',
  },
  {
    match: /sos|emergency|ambulance|medical|police/i,
    title: 'Official Emergency Helplines (India)',
    answer:
      'CivicShield AI does NOT automatically dispatch emergency services. Dial directly: 112 (All-in-one Emergency), 101 (Fire), 108 (Ambulance/Medical), 100 (Police). You can then log an urgent SOS report in the Citizen SOS portal for community coordination.',
  },
  {
    match: /report|how|submit|track|id/i,
    title: 'How CivicShield AI Reporting Works',
    answer:
      'Go to "Report Emergency", enter title and description (English, Hindi, or Hinglish, or use Voice Input), optionally attach photos/short video and GPS, then submit. You will receive a unique tracking ID (e.g. CS-XXXXXX-XXXX). An administrator reviews and verifies every report before public map publication.',
  },
];

export const civicKnowledgeAssistant = async (req, res) => {
  const question = String(req.body?.question || '').trim();
  const hit = KNOWLEDGE_BASE.find((k) => k.match.test(question));
  res.json({
    success: true,
    topic: hit?.title || 'CivicShield General Guidance',
    answer:
      hit?.answer ||
      'CivicShield AI supports reporting of floods, fires, road accidents, blockages, fallen trees, medical emergencies, and infrastructure damage in English, Hindi, or Hinglish. For immediate life-safety threats, dial official emergency helpline 112 directly.',
    disclaimer:
      'General preparedness guidance from the curated CivicShield knowledge base — NOT an official emergency instruction or confirmed dispatch notice.',
  });
};
