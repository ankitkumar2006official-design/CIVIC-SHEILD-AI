import { Incident } from '../models/Incident.js';
import { User, normalizeRoles, pickPrimaryRole } from '../models/User.js';
import { Assignment } from '../models/Assignment.js';
import { AuditLog } from '../models/AuditLog.js';
import { Notification } from '../models/Notification.js';
import { createAndEmitNotification, emitToAdmins, emitToRoom } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  analyzeIncidentWithAI,
  generateResponsePlanWithAI,
  evaluateIncidentPriority,
  analyzeImageEvidenceWithAI,
  generateClarificationQuestionsWithAI,
} from '../services/groqService.js';
import { detectPotentialDuplicates } from '../services/duplicateService.js';

export const getDashboardOverview = async (req, res, next) => {
  try {
    const scope = req.demoRestricted
      ? { isDemo: true }
      : req.query.includeDemo === 'false'
      ? { isDemo: false }
      : {};
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalIncidents,
      newReportsToday,
      demoIncidents,
      pendingVerification,
      verifiedIncidents,
      rejectedIncidents,
      criticalIncidents,
      highPriorityIncidents,
      resolvedIncidents,
      activeVolunteers,
      pendingAssignments,
      activeAssignments,
      recentIncidents,
      recentAuditLogs,
    ] = await Promise.all([
      Incident.countDocuments(scope),
      Incident.countDocuments({ ...scope, createdAt: { $gte: startOfToday } }),
      Incident.countDocuments({ isDemo: true }),
      Incident.countDocuments({ ...scope, verificationStatus: 'Pending' }),
      Incident.countDocuments({ ...scope, verificationStatus: 'Verified' }),
      Incident.countDocuments({ ...scope, verificationStatus: 'Rejected' }),
      Incident.countDocuments({ ...scope, severity: 'Critical', incidentStatus: { $nin: ['Resolved', 'Rejected'] } }),
      Incident.countDocuments({ ...scope, severity: 'High', incidentStatus: { $nin: ['Resolved', 'Rejected'] } }),
      Incident.countDocuments({ ...scope, incidentStatus: 'Resolved' }),
      User.countDocuments({
        $or: [
          { role: { $in: ['volunteer', 'responder'] } },
          { roles: { $in: ['volunteer', 'responder'] } },
        ],
        isActive: true,
        availability: { $in: ['available', 'busy'] },
      }),
      Assignment.countDocuments({ ...scope, status: 'pending' }),
      Assignment.countDocuments({ ...scope, status: { $in: ['pending', 'accepted', 'in_progress'] } }),
      Incident.find(scope)
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('reportedBy', 'name email'),
      AuditLog.find(scope).sort({ createdAt: -1 }).limit(10),
    ]);

    res.json({
      success: true,
      stats: {
        totalIncidents,
        newReportsToday,
        demoIncidents,
        realIncidents: Math.max(0, totalIncidents - (req.query.includeDemo === 'false' ? 0 : demoIncidents)),
        pendingVerification,
        verifiedIncidents,
        rejectedIncidents,
        criticalIncidents,
        highPriorityIncidents,
        resolvedIncidents,
        activeVolunteers,
        pendingAssignments,
        activeAssignments,
      },
      recentIncidents,
      recentAuditLogs,
    });
  } catch (err) {
    next(err);
  }
};

export const getAdminIncidents = async (req, res, next) => {
  try {
    const {
      category,
      severity,
      verificationStatus,
      incidentStatus,
      search,
      includeDemo,
      isSos,
      duplicateSuspected,
    } = req.query;

    const filter = {};
    if (category) filter.category = category;
    if (severity) filter.severity = severity;
    if (verificationStatus) filter.verificationStatus = verificationStatus;
    if (incidentStatus) filter.incidentStatus = incidentStatus;
    if (includeDemo === 'false') filter.isDemo = false;
    else if (includeDemo === 'only') filter.isDemo = true;
    if (isSos === 'true') filter.isSos = true;
    if (duplicateSuspected === 'true') filter['relatedReports.0'] = { $exists: true };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ reportId: regex }, { title: regex }, { description: regex }, { address: regex }];
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      reportId: { reportId: 1 },
      severity: { severity: 1, createdAt: -1 },
    };
    const sortSpec = sortMap[req.query.sort] || { createdAt: -1 };

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('reportedBy', 'name email phone')
        .populate('assignedVolunteers', 'name email availability')
        .populate('departmentId', 'name code'),
      Incident.countDocuments(filter),
    ]);

    res.json({
      success: true,
      incidents,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
};

export const verifyIncident = async (req, res, next) => {
  try {
    const { verificationStatus, rejectionReason, note } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    if (verificationStatus === 'Rejected' && (!rejectionReason || !rejectionReason.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason is mandatory when rejecting an incident report.',
      });
    }

    if (req.demoRestricted && !incident.isDemo) {
      return res.status(403).json({
        success: false,
        message: 'Hackathon demo accounts can only verify or reject simulated [DEMO] incidents.',
      });
    }

    const previousVerification = incident.verificationStatus;
    const previousStatus = incident.incidentStatus;
    incident.verificationStatus = verificationStatus;
    incident.verifiedBy = req.user._id;
    incident.verifiedAt = new Date();

    if (verificationStatus === 'Verified') {
      incident.rejectionReason = '';
      if (incident.incidentStatus === 'Submitted' || incident.incidentStatus === 'Under Review') {
        incident.incidentStatus = 'Verified';
      }
    } else if (verificationStatus === 'Rejected') {
      incident.rejectionReason = rejectionReason.trim();
      incident.incidentStatus = 'Rejected';
    }

    incident.timeline.push({
      event: `Incident ${verificationStatus}`,
      detail:
        verificationStatus === 'Rejected'
          ? `Reason: ${incident.rejectionReason}`
          : note || `Verification updated from ${previousVerification} to ${verificationStatus}.`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });

    if (note) {
      incident.adminNotes.push({
        note,
        author: req.user._id,
        authorName: req.user.name,
      });
    }

    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: verificationStatus === 'Verified' ? 'INCIDENT_VERIFIED' : 'INCIDENT_REJECTED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: {
        previousVerification,
        verificationStatus,
        previousStatus,
        newStatus: incident.incidentStatus,
        rejectionReason: incident.rejectionReason,
        note,
      },
      isDemo: incident.isDemo,
    });

    await createAndEmitNotification({
      recipientId: incident.reportedBy,
      title: `Report ${verificationStatus}: ${incident.reportId}`,
      message:
        verificationStatus === 'Verified'
          ? `Your report "${incident.title}" has been verified by the CivicShield AI command centre.`
          : `Your report "${incident.title}" was rejected. Reason: ${incident.rejectionReason}`,
      type: verificationStatus === 'Verified' ? 'incident_verified' : 'incident_rejected',
      relatedIncidentId: incident._id,
      relatedReportId: incident.reportId,
      isDemo: incident.isDemo,
    });

    emitToAdmins('incident:updated', {
      incidentId: incident._id,
      reportId: incident.reportId,
      verificationStatus,
      incidentStatus: incident.incidentStatus,
    });

    res.json({
      success: true,
      message: `Incident marked as ${verificationStatus}.`,
      incident,
    });
  } catch (err) {
    next(err);
  }
};

export const updateSeverity = async (req, res, next) => {
  try {
    const { severity, note } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    const previous = incident.severity;
    incident.severity = severity;
    incident.severitySource = 'admin_verified';
    if (note) {
      incident.adminNotes.push({
        note: `Severity changed ${previous} → ${severity}: ${note}`,
        author: req.user._id,
        authorName: req.user.name,
      });
    }
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'SEVERITY_UPDATED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { from: previous, to: severity, note },
      isDemo: incident.isDemo,
    });

    emitToAdmins('incident:updated', {
      incidentId: incident._id,
      reportId: incident.reportId,
      severity,
    });

    res.json({
      success: true,
      message: `Severity updated to ${severity}.`,
      incident,
    });
  } catch (err) {
    next(err);
  }
};

export const addAdminNote = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    incident.adminNotes.push({
      note: req.body.note,
      author: req.user._id,
      authorName: req.user.name,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'ADMIN_NOTE_ADDED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { note: req.body.note },
      isDemo: incident.isDemo,
    });

    res.json({
      success: true,
      message: 'Administrator note added.',
      incident,
    });
  } catch (err) {
    next(err);
  }
};

export const getAnalytics = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};

    const [bySeverity, byCategory, byStatus, byVerification, dailyTrend] = await Promise.all([
      Incident.aggregate([
        { $match: scope },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
      ]),
      Incident.aggregate([
        { $match: scope },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
      ]),
      Incident.aggregate([
        { $match: scope },
        { $group: { _id: '$incidentStatus', count: { $sum: 1 } } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
      ]),
      Incident.aggregate([
        { $match: scope },
        { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
      ]),
      Incident.aggregate([
        { $match: { ...scope, createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: '$_id', count: 1 } },
      ]),
    ]);

    res.json({
      success: true,
      analytics: {
        bySeverity,
        byCategory,
        byStatus,
        byVerification,
        dailyTrend,
        ...(await (async () => {
          const [verifiedTotal, allTotal, suspiciousCount, resolvedDocs] = await Promise.all([
            Incident.countDocuments({ ...scope, verificationStatus: 'Verified' }),
            Incident.countDocuments(scope),
            Incident.countDocuments({ ...scope, 'suspiciousFlags.0': { $exists: true } }),
            Incident.find({ ...scope, incidentStatus: 'Resolved' })
              .select('createdAt updatedAt resolvedAt')
              .limit(200),
          ]);
          const resolutionHours = resolvedDocs
            .map((d) => {
              const end = d.resolvedAt || d.updatedAt;
              return end ? Math.max(0, (new Date(end) - new Date(d.createdAt)) / 36e5) : null;
            })
            .filter((v) => v !== null);
          const avgResolutionHours = resolutionHours.length
            ? Number((resolutionHours.reduce((a, b) => a + b, 0) / resolutionHours.length).toFixed(1))
            : null;
          return {
            verificationRate: allTotal ? Math.round((verifiedTotal / allTotal) * 100) : 0,
            suspiciousCount,
            avgResolutionHours,
          };
        })()),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const getVolunteerRecommendations = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }
    const volunteers = await User.find({
      role: { $in: ['volunteer', 'responder'] },
      isActive: true,
    }).select('-passwordHash');

    const activeAssignments = await Assignment.aggregate([
      { $match: { status: { $in: ['pending', 'accepted', 'in_progress'] } } },
      { $group: { _id: '$volunteerId', count: { $sum: 1 } } },
    ]);
    const workloadMap = new Map(activeAssignments.map((a) => [a._id.toString(), a.count]));
    const recommendedSkills = (incident.aiAnalysis?.recommendedSkills || []).map((s) => s.toLowerCase());

    const ranked = volunteers
      .map((v) => {
        let score = 0;
        const reasons = [];
        if (v.availability === 'available') {
          score += 40;
          reasons.push('Available');
        } else if (v.availability === 'busy') {
          score += 10;
          reasons.push('Currently busy');
        }
        const workload = workloadMap.get(v._id.toString()) || 0;
        const workloadBonus = Math.max(0, 25 - workload * 8);
        score += workloadBonus;
        reasons.push(`${workload} active task(s)`);

        const matchedSkills = (v.skills || []).filter((sk) =>
          recommendedSkills.some((rs) => sk.toLowerCase().includes(rs) || rs.includes(sk.toLowerCase()))
        );
        if (matchedSkills.length) {
          score += Math.min(30, matchedSkills.length * 15);
          reasons.push(`Skill match: ${matchedSkills.join(', ')}`);
        }
        return {
          volunteer: v.toSafeJSON(),
          score,
          workload,
          matchedSkills,
          reasons,
        };
      })
      .sort((a, b) => b.score - a.score);

    res.json({
      success: true,
      note: 'Recommendations assist administrator judgement only. No volunteer is auto-assigned or dispatched.',
      recommendations: ranked.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
};

const csvCell = (val) => {
  const s = String(val ?? '');
  // Neutralize CSV formula injection (=, +, -, @)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const exportIncidentsCsv = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    if (req.query.category) scope.category = req.query.category;
    if (req.query.severity) scope.severity = req.query.severity;

    const incidents = await Incident.find(scope)
      .sort({ createdAt: -1 })
      .limit(1000)
      .select('reportId title category severity severitySource verificationStatus incidentStatus address coordinates isDemo aiConfidence aiSummary createdAt resolvedAt');

    const header = [
      'Report ID',
      'Title',
      'Category',
      'Severity',
      'Severity Source',
      'Verification',
      'Status',
      'Address',
      'Latitude',
      'Longitude',
      'AI Confidence',
      'Simulated Demo',
      'Created At',
      'Resolved At',
      'AI Summary',
    ].join(',');

    const rows = incidents.map((i) => {
      const [lng, lat] = i.coordinates?.coordinates || ['', ''];
      return [
        i.reportId,
        i.title,
        i.category,
        i.severity,
        i.severitySource,
        i.verificationStatus,
        i.incidentStatus,
        i.address,
        lat,
        lng,
        i.aiConfidence ?? '',
        i.isDemo ? 'YES' : 'NO',
        i.createdAt?.toISOString() || '',
        i.resolvedAt?.toISOString() || '',
        i.aiSummary || '',
      ]
        .map(csvCell)
        .join(',');
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="civicshield-incidents.csv"');
    res.status(200).send([header, ...rows].join('\n'));
  } catch (err) {
    next(err);
  }
};

export const mergeDuplicateIncident = async (req, res, next) => {
  try {
    const primaryId = req.params.id;
    const { duplicateIncidentId, reason } = req.body;
    if (!duplicateIncidentId || duplicateIncidentId === primaryId) {
      return res.status(400).json({ success: false, message: 'Provide a different duplicateIncidentId to merge.' });
    }

    const [primary, duplicate] = await Promise.all([
      Incident.findById(primaryId),
      Incident.findById(duplicateIncidentId),
    ]);
    if (!primary || !duplicate) {
      return res.status(404).json({ success: false, message: 'Primary or duplicate incident not found.' });
    }

    // Non-destructive merge: preserve original duplicate record & history
    duplicate.mergedInto = primary._id;
    duplicate.timeline.push({
      event: 'Merged Into Related Incident',
      detail: `Linked under ${primary.reportId}${reason ? `: ${reason}` : ''}. Original history preserved.`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await duplicate.save();

    if (!primary.mergedReports.some((m) => m.incidentId?.toString() === duplicate._id.toString())) {
      primary.mergedReports.push({
        incidentId: duplicate._id,
        reportId: duplicate.reportId,
        mergedBy: req.user.name,
      });
      primary.timeline.push({
        event: 'Related Report Merged',
        detail: `Linked ${duplicate.reportId} (${duplicate.title}) under this primary report.`,
        actorName: req.user.name,
        actorRole: req.user.role,
      });
      await primary.save();
    }

    await recordAuditLog({
      admin: req.user,
      action: 'INCIDENT_MERGED',
      incidentId: primary._id,
      reportId: primary.reportId,
      details: { mergedReportId: duplicate.reportId, reason: reason || 'Related duplicate report' },
      isDemo: primary.isDemo,
    });

    res.json({
      success: true,
      message: `${duplicate.reportId} linked under ${primary.reportId} (original report preserved).`,
      primary,
    });
  } catch (err) {
    next(err);
  }
};

export const getPriorityQueue = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    const pending = await Incident.find({
      ...scope,
      verificationStatus: 'Pending',
      mergedInto: { $eq: null },
    })
      .select('reportId title category severity isSos imageUrls relatedReports suspiciousFlags address isDemo createdAt')
      .lean();

    const sevPoints = { Critical: 50, High: 35, Medium: 20, Low: 10 };
    const now = Date.now();

    const queue = pending
      .map((inc) => {
        const ageHours = Math.max(0, (now - new Date(inc.createdAt).getTime()) / 36e5);
        const score =
          (sevPoints[inc.severity] || 15) +
          (inc.isSos ? 25 : 0) +
          Math.min(20, Math.floor(ageHours)) +
          Math.min(10, (inc.imageUrls?.length || 0) * 5) +
          Math.min(10, (inc.relatedReports?.length || 0) * 5);

        const criteria = [
          `${inc.severity} preliminary severity`,
          ...(inc.isSos ? ['SOS tagged'] : []),
          `${Math.floor(ageHours)}h awaiting review`,
          ...(inc.imageUrls?.length ? [`${inc.imageUrls.length} photo(s)`] : []),
          ...(inc.relatedReports?.length ? [`${inc.relatedReports.length} related report(s)`] : []),
        ];

        return {
          ...inc,
          priorityScore: score,
          ageHours: Number(ageHours.toFixed(1)),
          criteria,
        };
      })
      .sort((a, b) => b.priorityScore - a.priorityScore)
      .slice(0, 15);

    res.json({
      success: true,
      queue,
      note: 'Transparent heuristic priority queue for administrator review. Does not replace human triage.',
    });
  } catch (err) {
    next(err);
  }
};

export const acknowledgeIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    incident.acknowledgedBy = req.user._id;
    incident.acknowledgedAt = new Date();
    if (incident.incidentStatus === 'Submitted') incident.incidentStatus = 'Under Review';
    incident.timeline.push({
      event: incident.isSos ? 'SOS Acknowledged' : 'Report Acknowledged',
      detail: req.body?.note || 'Administrator acknowledged incoming report for immediate review.',
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: incident.isSos ? 'SOS_ACKNOWLEDGED' : 'INCIDENT_ACKNOWLEDGED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { note: req.body?.note || '' },
      isDemo: incident.isDemo,
    });

    await createAndEmitNotification({
      recipientId: incident.reportedBy,
      title: `Report Acknowledged: ${incident.reportId}`,
      message: `An administrator has acknowledged "${incident.title}" and begun review. Note: external emergency services are NOT dispatched automatically.`,
      type: 'status_updated',
      relatedIncidentId: incident._id,
      relatedReportId: incident.reportId,
      isDemo: incident.isDemo,
    });

    res.json({ success: true, message: 'Incident acknowledged.', incident });
  } catch (err) {
    next(err);
  }
};

export const requestAdditionalEvidence = async (req, res, next) => {
  try {
    const message = String(req.body?.message || req.body?.question || '').trim();
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    const deadlineRaw = req.body?.deadline ? new Date(req.body.deadline) : null;
    const deadline = deadlineRaw && !Number.isNaN(deadlineRaw.getTime()) ? deadlineRaw : null;

    if (!message || message.length < 5) {
      return res.status(400).json({ success: false, message: 'Describe what additional evidence is needed.' });
    }
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    incident.evidenceRequests.push({
      question: message,
      reason,
      deadline,
      status: 'pending',
      requestedBy: req.user._id,
      requestedByName: req.user.name,
      requestedAt: new Date(),
    });
    incident.timeline.push({
      event: 'Additional Evidence Requested',
      detail: `${message}${reason ? ` (Reason: ${reason})` : ''}`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    incident.adminNotes.push({
      note: `Evidence requested: ${message}`,
      author: req.user._id,
      authorName: req.user.name,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'EVIDENCE_REQUESTED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { message, reason, deadline },
      isDemo: incident.isDemo,
    });

    await createAndEmitNotification({
      recipientId: incident.reportedBy,
      title: `Additional Evidence Requested: ${incident.reportId}`,
      message,
      type: 'status_updated',
      relatedIncidentId: incident._id,
      relatedReportId: incident.reportId,
      isDemo: incident.isDemo,
    });

    res.json({ success: true, message: 'Evidence request sent to citizen.', incident });
  } catch (err) {
    next(err);
  }
};

export const assignDepartment = async (req, res, next) => {
  try {
    const { departmentId } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const prevDept = incident.departmentId || null;
    incident.departmentId = departmentId || null;
    incident.timeline.push({
      event: 'Department Assigned',
      detail: departmentId ? `Assigned to department ID ${departmentId}.` : 'Department cleared.',
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'DEPARTMENT_ASSIGNED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { from: prevDept, to: departmentId || null },
      isDemo: incident.isDemo,
    });

    const populated = await Incident.findById(incident._id).populate('departmentId', 'name code');
    res.json({ success: true, message: 'Department updated.', incident: populated });
  } catch (err) {
    next(err);
  }
};

export const getSlaMetrics = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    const verifyTargetHrs = Math.max(0.5, Number(req.query.verifyTargetHrs) || 4);
    const resolveTargetHrs = Math.max(1, Number(req.query.resolveTargetHrs) || 24);
    const now = Date.now();

    const [pendingDocs, verifiedDocs, resolvedDocs, activeAssignments] = await Promise.all([
      Incident.find({ ...scope, verificationStatus: 'Pending', mergedInto: { $eq: null } })
        .select('reportId title category severity isSos assignedVolunteers isDemo createdAt')
        .lean(),
      Incident.find({ ...scope, verifiedAt: { $ne: null } })
        .select('createdAt verifiedAt')
        .limit(200)
        .lean(),
      Incident.find({ ...scope, incidentStatus: 'Resolved' })
        .select('createdAt resolvedAt updatedAt')
        .limit(200)
        .lean(),
      Assignment.find({ ...scope, status: { $in: ['pending', 'accepted', 'in_progress'] } })
        .populate('incidentId', 'reportId title severity')
        .populate('volunteerId', 'name')
        .lean(),
    ]);

    const avg = (arr) =>
      arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

    const verifyTurnaroundHrs = avg(
      verifiedDocs.map((d) => Math.max(0, (new Date(d.verifiedAt) - new Date(d.createdAt)) / 36e5))
    );
    const resolveTurnaroundHrs = avg(
      resolvedDocs.map((d) =>
        Math.max(0, (new Date(d.resolvedAt || d.updatedAt) - new Date(d.createdAt)) / 36e5)
      )
    );

    const ageingCases = pendingDocs
      .map((d) => {
        const ageHours = Number(((now - new Date(d.createdAt).getTime()) / 36e5).toFixed(1));
        return {
          ...d,
          ageHours,
          breachedVerifyTarget: ageHours > verifyTargetHrs,
          unassignedCritical:
            ['Critical', 'High'].includes(d.severity) && (!d.assignedVolunteers || d.assignedVolunteers.length === 0),
        };
      })
      .sort((a, b) => b.ageHours - a.ageHours);

    const overdueAssignments = activeAssignments
      .map((a) => ({
        _id: a._id,
        reportId: a.incidentId?.reportId || '—',
        title: a.incidentId?.title || '',
        volunteerName: a.volunteerId?.name || '—',
        status: a.status,
        ageHours: Number(((now - new Date(a.assignedAt).getTime()) / 36e5).toFixed(1)),
      }))
      .filter((a) => a.ageHours > resolveTargetHrs / 2);

    res.json({
      success: true,
      targets: { verifyTargetHrs, resolveTargetHrs },
      metrics: {
        pendingCount: pendingDocs.length,
        breachedVerificationCount: ageingCases.filter((c) => c.breachedVerifyTarget).length,
        criticalUnassignedCount: ageingCases.filter((c) => c.unassignedCritical).length,
        overdueAssignmentCount: overdueAssignments.length,
        avgVerificationHours: verifyTurnaroundHrs,
        avgResolutionHours: resolveTurnaroundHrs,
      },
      ageingCases: ageingCases.slice(0, 20),
      overdueAssignments: overdueAssignments.slice(0, 15),
      disclaimer:
        'Targets are configurable internal CivicShield benchmarks — NOT official government SLAs.',
    });
  } catch (err) {
    next(err);
  }
};

export const getRelationshipGraph = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    const incidents = await Incident.find(scope)
      .sort({ createdAt: -1 })
      .limit(100)
      .select('reportId title category severity verificationStatus incidentStatus address coordinates relatedReports mergedReports mergedInto isDemo createdAt')
      .lean();

    const byId = new Map(incidents.map((i) => [i._id.toString(), i]));
    const edges = [];
    const seen = new Set();

    for (const inc of incidents) {
      for (const rel of inc.relatedReports || []) {
        const targetId = rel.incidentId?.toString();
        if (!targetId || !byId.has(targetId)) continue;
        const pairKey = [inc._id.toString(), targetId].sort().join('--');
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        edges.push({
          from: inc.reportId,
          to: rel.reportId,
          type: 'related_candidate',
          similarityScore: rel.similarityScore,
          distanceMeters: rel.distanceMeters,
          reason: rel.reason,
        });
      }
      for (const m of inc.mergedReports || []) {
        const targetId = m.incidentId?.toString();
        if (!targetId) continue;
        edges.push({
          from: inc.reportId,
          to: m.reportId,
          type: 'merged',
          similarityScore: 1,
          reason: `Admin-merged by ${m.mergedBy || 'admin'} (original history preserved)`,
        });
      }
    }

    // Recurring hazard locations
    const locMap = new Map();
    for (const inc of incidents) {
      const key = (inc.address || 'Unspecified').trim();
      if (!locMap.has(key)) locMap.set(key, { area: key, count: 0, categories: new Set() });
      const entry = locMap.get(key);
      entry.count++;
      entry.categories.add(inc.category);
    }
    const recurringAreas = [...locMap.values()]
      .filter((a) => a.count >= 2)
      .map((a) => ({ area: a.area, count: a.count, categories: [...a.categories] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    res.json({
      success: true,
      nodes: incidents.map((i) => ({
        id: i._id,
        reportId: i.reportId,
        title: i.title,
        category: i.category,
        severity: i.severity,
        verificationStatus: i.verificationStatus,
        isDemo: i.isDemo,
      })),
      edges,
      recurringAreas,
      note: 'Links reflect AI/geospatial similarity candidates and admin-approved merges. Incidents are never auto-merged.',
    });
  } catch (err) {
    next(err);
  }
};

export const exportAuditLogsCsv = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    const logs = await AuditLog.find(scope).sort({ createdAt: -1 }).limit(1000).lean();
    const header = ['Timestamp', 'Admin', 'Action', 'Report ID', 'Simulated', 'Details'].join(',');
    const rows = logs.map((l) =>
      [
        l.createdAt?.toISOString() || '',
        l.adminName || '',
        l.action,
        l.reportId || '',
        l.isDemo ? 'YES' : 'NO',
        JSON.stringify(l.details || {}),
      ]
        .map(csvCell)
        .join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="civicshield-audit-logs.csv"');
    res.status(200).send([header, ...rows].join('\n'));
  } catch (err) {
    next(err);
  }
};

export const getVolunteers = async (req, res, next) => {
  try {
    const volunteers = await User.find({
      ...(req.demoRestricted ? { isDemo: true } : {}),
      $or: [
        { role: { $in: ['volunteer', 'responder'] } },
        { roles: { $in: ['volunteer', 'responder'] } },
      ],
    })
      .sort({ createdAt: -1 })
      .select('-passwordHash');

    const assignmentStats = await Assignment.aggregate([
      {
        $group: {
          _id: { volunteerId: '$volunteerId', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);

    const statsMap = {};
    for (const row of assignmentStats) {
      const id = row._id.volunteerId.toString();
      if (!statsMap[id]) statsMap[id] = { pending: 0, active: 0, completed: 0 };
      if (row._id.status === 'pending') statsMap[id].pending += row.count;
      else if (['accepted', 'in_progress'].includes(row._id.status)) statsMap[id].active += row.count;
      else if (row._id.status === 'completed') statsMap[id].completed += row.count;
    }

    res.json({
      success: true,
      volunteers: volunteers.map((v) => ({
        ...v.toSafeJSON(),
        assignmentCounts: statsMap[v._id.toString()] || { pending: 0, active: 0, completed: 0 },
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const getUsers = async (req, res, next) => {
  try {
    const filter = req.demoRestricted ? { isDemo: true } : {};
    if (req.query.role) {
      filter.$or = [{ role: req.query.role }, { roles: req.query.role }];
    }
    if (req.query.search && req.query.search.trim()) {
      const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchCond = [{ name: rx }, { email: rx }];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).select('-passwordHash');
    res.json({
      success: true,
      users: users.map((u) => u.toSafeJSON()),
    });
  } catch (err) {
    next(err);
  }
};

export const updateUserRoles = async (req, res, next) => {
  try {
    const { roles: requestedRoles, reason } = req.body;
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Security safeguard 1: prevent self-role modification
    if (target._id.toString() === req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You cannot modify your own roles. Another authorized administrator must update your access.',
      });
    }

    const actorRoles = req.userRoles || req.user.getNormalizedRoles();
    const isSuperAdmin = actorRoles.includes('super_admin');
    const previousRoles = target.getNormalizedRoles();
    const nextRoles = normalizeRoles(requestedRoles, 'citizen');

    // Security safeguard 2: only super_admin can grant or revoke super_admin
    const touchesSuperAdmin =
      previousRoles.includes('super_admin') !== nextRoles.includes('super_admin');
    if (touchesSuperAdmin && !isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only a super_admin can grant or revoke the super_admin role.',
      });
    }

    // Security safeguard 3: prevent removing the last active super_admin
    if (previousRoles.includes('super_admin') && !nextRoles.includes('super_admin')) {
      const otherSuperAdmins = await User.countDocuments({
        _id: { $ne: target._id },
        isActive: true,
        $or: [{ role: 'super_admin' }, { roles: 'super_admin' }],
      });
      if (otherSuperAdmins === 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot remove super_admin from the last active super administrator.',
        });
      }
    }

    // Security safeguard 4: only admin/super_admin can grant admin or department_admin
    const grantsAdmin =
      !previousRoles.some((r) => ['admin', 'department_admin'].includes(r)) &&
      nextRoles.some((r) => ['admin', 'department_admin'].includes(r));
    if (grantsAdmin && !actorRoles.some((r) => ['admin', 'super_admin'].includes(r))) {
      return res.status(403).json({
        success: false,
        message: 'Only an admin or super_admin can grant administrator privileges.',
      });
    }

    target.roles = nextRoles;
    target.role = pickPrimaryRole(nextRoles);
    const added = nextRoles.filter((r) => !previousRoles.includes(r));
    const removed = previousRoles.filter((r) => !nextRoles.includes(r));
    const action = added.length && !removed.length ? 'granted' : removed.length && !added.length ? 'revoked' : 'updated';

    target.roleHistory.push({
      action,
      previousRoles,
      newRoles: nextRoles,
      changedBy: req.user._id,
      changedByName: req.user.name,
      reason: reason || 'Updated via Admin Role Management',
    });
    await target.save();

    await recordAuditLog({
      admin: req.user,
      action: 'USER_ROLES_UPDATED',
      details: {
        targetUserId: target._id,
        targetEmail: target.email,
        previousRoles,
        newRoles: nextRoles,
        added,
        removed,
        reason: reason || '',
      },
      isDemo: target.isDemo,
    });

    res.json({
      success: true,
      message: `Roles updated for ${target.name}.`,
      user: target.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

export const getUserRoleHistory = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id).select('name email role roles roleHistory');
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    const auditEntries = await AuditLog.find({
      action: 'USER_ROLES_UPDATED',
      'details.targetUserId': target._id,
    })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();

    res.json({
      success: true,
      user: {
        id: target._id,
        name: target.name,
        email: target.email,
        roles: target.getNormalizedRoles(),
      },
      roleHistory: [...(target.roleHistory || [])].reverse(),
      auditEntries,
    });
  } catch (err) {
    next(err);
  }
};

export const toggleUserStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (target._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own admin account.' });
    }

    target.isActive = isActive;
    await target.save();

    await recordAuditLog({
      admin: req.user,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      details: { targetUserId: target._id, targetEmail: target.email, role: target.role },
    });

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'}.`,
      user: target.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

export const createAssignment = async (req, res, next) => {
  try {
    const { incidentId, volunteerId, taskType, notes } = req.body;

    const [incident, volunteer] = await Promise.all([
      Incident.findById(incidentId),
      User.findOne({ _id: volunteerId, role: { $in: ['volunteer', 'responder'] }, isActive: true }),
    ]);

    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }
    if (!volunteer) {
      return res.status(404).json({ success: false, message: 'Active volunteer not found.' });
    }
    if (volunteer.availability === 'offline') {
      return res.status(400).json({
        success: false,
        message: 'Cannot assign an offline responder. Update availability or choose another responder.',
      });
    }

    const existing = await Assignment.findOne({
      incidentId,
      volunteerId,
      status: { $in: ['pending', 'accepted', 'in_progress', 'arrived'] },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'This volunteer already has an active or pending assignment for this incident.',
      });
    }

    const assignment = await Assignment.create({
      incidentId,
      volunteerId,
      assignedBy: req.user._id,
      taskType: taskType || 'Safe Community Support & Situation Assessment',
      notes,
      status: 'pending',
      isDemo: incident.isDemo,
    });

    if (!incident.assignedVolunteers.some((v) => v.toString() === volunteer._id.toString())) {
      incident.assignedVolunteers.push(volunteer._id);
    }
    if (['Submitted', 'Under Review', 'Verified'].includes(incident.incidentStatus)) {
      incident.incidentStatus = 'Assigned';
    }
    incident.timeline.push({
      event: 'Responder Assigned',
      detail: `${volunteer.name} requested for "${assignment.taskType}".`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'VOLUNTEER_ASSIGNED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: {
        volunteerId: volunteer._id,
        volunteerName: volunteer.name,
        taskType: assignment.taskType,
      },
      isDemo: incident.isDemo,
    });

    await createAndEmitNotification({
      recipientId: volunteer._id,
      title: `New Assignment: ${incident.reportId}`,
      message: `You were assigned to "${incident.title}" (${assignment.taskType}). Review safety guidelines before accepting.`,
      type: 'incident_assigned',
      relatedIncidentId: incident._id,
      relatedReportId: incident.reportId,
      isDemo: incident.isDemo,
    });

    await createAndEmitNotification({
      recipientId: incident.reportedBy,
      title: `Volunteer Assigned: ${incident.reportId}`,
      message: `A community volunteer has been requested to assist with your report "${incident.title}".`,
      type: 'incident_assigned',
      relatedIncidentId: incident._id,
      relatedReportId: incident.reportId,
      isDemo: incident.isDemo,
    });

    emitToAdmins('assignment:created', {
      assignmentId: assignment._id,
      incidentId: incident._id,
      reportId: incident.reportId,
      volunteerName: volunteer.name,
    });
    emitToRoom(`user:${volunteer._id.toString()}`, 'assignment:created', {
      assignmentId: assignment._id,
      incidentId: incident._id,
      reportId: incident.reportId,
      taskType: assignment.taskType,
    });

    const populated = await Assignment.findById(assignment._id)
      .populate('incidentId', 'reportId title category severity address coordinates incidentStatus isDemo')
      .populate('volunteerId', 'name email phone skills availability');

    res.status(201).json({
      success: true,
      message: `Assignment request sent to ${volunteer.name}.`,
      assignment: populated,
    });
  } catch (err) {
    next(err);
  }
};

export const getAdminAssignments = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    if (req.query.status) scope.status = req.query.status;

    const assignments = await Assignment.find(scope)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('incidentId', 'reportId title category severity address incidentStatus verificationStatus isDemo')
      .populate('volunteerId', 'name email phone skills availability')
      .populate('assignedBy', 'name email');

    res.json({
      success: true,
      assignments,
    });
  } catch (err) {
    next(err);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    const logs = await AuditLog.find(scope)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('adminId', 'name email');

    res.json({
      success: true,
      logs,
    });
  } catch (err) {
    next(err);
  }
};

export const broadcastAdminNotification = async (req, res, next) => {
  try {
    const { title, message, targetRole } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required.' });
    }

    const userFilter = { isActive: true };
    if (targetRole && ['citizen', 'volunteer', 'admin'].includes(targetRole)) {
      userFilter.role = targetRole;
    }
    const recipients = await User.find(userFilter).select('_id');
    if (!recipients.length) {
      return res.json({ success: true, sentCount: 0, message: 'No matching recipients found.' });
    }

    const created = await Notification.insertMany(
      recipients.map((u) => ({
        recipientId: u._id,
        title,
        message,
        type: 'system',
      }))
    );

    await recordAuditLog({
      admin: req.user,
      action: 'NOTIFICATION_BROADCAST',
      details: { title, targetRole: targetRole || 'all', sentCount: created.length },
    });

    res.status(201).json({
      success: true,
      sentCount: created.length,
      message: `Notification sent to ${created.length} user(s).`,
    });
  } catch (err) {
    next(err);
  }
};

export const reanalyzeIncidentWithAI = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    const aiResult = await analyzeIncidentWithAI({
      title: incident.title,
      description: incident.description,
      categoryHint: incident.category,
      address: incident.address,
      skipCache: true,
    });

    const previousCategory = incident.aiAnalysis?.category || '';
    const previousSeverity = incident.aiAnalysis?.severity || '';

    incident.aiAnalysis = {
      category: aiResult.category,
      subcategory: aiResult.subcategory || '',
      severity: aiResult.severity,
      confidence: aiResult.confidence,
      summary: aiResult.summary,
      translatedSummary: aiResult.translatedSummary || '',
      detectedLanguage: aiResult.detectedLanguage || 'en',
      urgencyIndicators: aiResult.urgencyIndicators || [],
      locationEntities: aiResult.locationEntities || [],
      peopleAffectedEstimate: aiResult.peopleAffectedEstimate || '',
      potentialHazards: aiResult.potentialHazards || [],
      recommendedDepartment: aiResult.recommendedDepartment || '',
      suggestedPriority: aiResult.suggestedPriority || 'P3 - Standard',
      assistanceRequired: aiResult.assistanceRequired || [],
      keywords: aiResult.keywords || [],
      explanation: aiResult.explanation || '',
      missingInfo: aiResult.missingInfo || [],
      verificationPriority: aiResult.verificationPriority || 'Standard',
      recommendedSkills: aiResult.recommendedSkills || [],
      visionSupported: Boolean(aiResult.visionSupported),
      visionNote: aiResult.visionNote || '',
      requiresHumanVerification: true,
      provider: aiResult.provider,
      model: aiResult.model || '',
      analysisVersion: aiResult.analysisVersion || '2.0',
      fallbackReason: aiResult.fallbackReason || '',
      analyzedAt: aiResult.analyzedAt || new Date(),
      disclaimer:
        'AI-generated preliminary assessment. Not a verified emergency confirmation or dispatch notice.',
    };
    incident.priorityRecommendation = evaluateIncidentPriority({ incident, aiResult });
    incident.aiConfidence = aiResult.confidence;
    incident.aiSummary = aiResult.summary;
    incident.aiAnalysisHistory.push({
      kind: 'reanalysis',
      provider: aiResult.provider,
      model: aiResult.model || '',
      analysisVersion: aiResult.analysisVersion || '2.0',
      suggestedCategory: aiResult.category || '',
      suggestedSeverity: aiResult.severity || '',
      suggestedPriority: aiResult.suggestedPriority || '',
      confidence: aiResult.confidence ?? null,
      summary: aiResult.summary || '',
      payload: {
        previousCategory,
        previousSeverity,
        subcategory: aiResult.subcategory || '',
        urgencyIndicators: aiResult.urgencyIndicators || [],
        potentialHazards: aiResult.potentialHazards || [],
        missingInfo: aiResult.missingInfo || [],
        fallbackReason: aiResult.fallbackReason || '',
      },
      actorName: req.user.name,
      actorRole: req.user.role,
      createdAt: aiResult.analyzedAt || new Date(),
    });
    incident.timeline.push({
      event: 'AI Analysis Refreshed',
      detail: `Re-analyzed via ${aiResult.provider === 'groq' ? `Groq (${aiResult.model})` : 'rule-based fallback'}. Verification status unchanged.`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'AI_REANALYZED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: {
        provider: aiResult.provider,
        model: aiResult.model,
        previousCategory,
        suggestedCategory: aiResult.category,
        previousSeverity,
        suggestedSeverity: aiResult.severity,
      },
      isDemo: incident.isDemo,
    });

    res.json({
      success: true,
      message: 'Fresh AI analysis stored (prior history preserved; verification status untouched).',
      incident,
    });
  } catch (err) {
    next(err);
  }
};

export const reassignAssignment = async (req, res, next) => {
  try {
    const { newVolunteerId, reason, notes } = req.body;
    const oldAssignment = await Assignment.findById(req.params.id).populate('incidentId');
    if (!oldAssignment) {
      return res.status(404).json({ success: false, message: 'Original assignment not found.' });
    }
    if (!['pending', 'accepted', 'in_progress', 'arrived', 'declined'].includes(oldAssignment.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot reassign an assignment in "${oldAssignment.status}" status.`,
      });
    }
    if (oldAssignment.volunteerId.toString() === newVolunteerId) {
      return res.status(400).json({
        success: false,
        message: 'Select a different responder to reassign.',
      });
    }

    const newVolunteer = await User.findOne({
      _id: newVolunteerId,
      role: { $in: ['volunteer', 'responder'] },
      isActive: true,
    });
    if (!newVolunteer) {
      return res.status(404).json({ success: false, message: 'Replacement responder not found.' });
    }
    if (newVolunteer.availability === 'offline') {
      return res.status(400).json({
        success: false,
        message: 'Cannot reassign to an offline responder.',
      });
    }

    const incident = oldAssignment.incidentId;
    const dupActive = await Assignment.findOne({
      incidentId: incident._id,
      volunteerId: newVolunteer._id,
      status: { $in: ['pending', 'accepted', 'in_progress', 'arrived'] },
    });
    if (dupActive) {
      return res.status(409).json({
        success: false,
        message: 'Replacement responder already has an active assignment on this incident.',
      });
    }

    const replacement = await Assignment.create({
      incidentId: incident._id,
      volunteerId: newVolunteer._id,
      assignedBy: req.user._id,
      taskType: oldAssignment.taskType,
      notes: notes || oldAssignment.notes,
      status: 'pending',
      reassignedFrom: oldAssignment._id,
      isDemo: incident.isDemo,
    });

    oldAssignment.status = 'reassigned';
    oldAssignment.reassignedTo = replacement._id;
    oldAssignment.reassignedBy = req.user._id;
    oldAssignment.reassignReason = reason;
    await oldAssignment.save();

    incident.assignedVolunteers = incident.assignedVolunteers.filter(
      (v) => v.toString() !== oldAssignment.volunteerId.toString()
    );
    if (!incident.assignedVolunteers.some((v) => v.toString() === newVolunteer._id.toString())) {
      incident.assignedVolunteers.push(newVolunteer._id);
    }
    incident.timeline.push({
      event: 'Assignment Reassigned',
      detail: `Reassigned to ${newVolunteer.name}. Reason: ${reason}`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'ASSIGNMENT_REASSIGNED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: {
        previousAssignmentId: oldAssignment._id,
        newAssignmentId: replacement._id,
        newVolunteerName: newVolunteer.name,
        reason,
      },
      isDemo: incident.isDemo,
    });

    await Promise.all([
      createAndEmitNotification({
        recipientId: oldAssignment.volunteerId,
        title: `Assignment Reassigned: ${incident.reportId}`,
        message: `Your assignment on "${incident.title}" was reassigned. Reason: ${reason}`,
        type: 'status_updated',
        relatedIncidentId: incident._id,
        relatedReportId: incident.reportId,
        isDemo: incident.isDemo,
      }),
      createAndEmitNotification({
        recipientId: newVolunteer._id,
        title: `New Reassigned Task: ${incident.reportId}`,
        message: `You were assigned to "${incident.title}" (${replacement.taskType}). Review safety guidelines before accepting.`,
        type: 'incident_assigned',
        relatedIncidentId: incident._id,
        relatedReportId: incident.reportId,
        isDemo: incident.isDemo,
      }),
      createAndEmitNotification({
        recipientId: incident.reportedBy,
        title: `Responder Updated: ${incident.reportId}`,
        message: `A new responder has been requested for "${incident.title}".`,
        type: 'status_updated',
        relatedIncidentId: incident._id,
        relatedReportId: incident.reportId,
        isDemo: incident.isDemo,
      }),
    ]);

    emitToAdmins('assignment:reassigned', {
      previousAssignmentId: oldAssignment._id,
      newAssignmentId: replacement._id,
      incidentId: incident._id,
      reportId: incident.reportId,
      newVolunteerName: newVolunteer.name,
    });
    emitToRoom(`user:${newVolunteer._id.toString()}`, 'assignment:reassigned', {
      assignmentId: replacement._id,
      reportId: incident.reportId,
    });

    res.status(201).json({
      success: true,
      message: `Reassigned to ${newVolunteer.name} (previous history preserved).`,
      assignment: replacement,
      previousAssignment: oldAssignment,
    });
  } catch (err) {
    next(err);
  }
};

export const updateVolunteerAvailability = async (req, res, next) => {
  try {
    const { availability } = req.body;
    const volunteer = await User.findOneAndUpdate(
      { _id: req.params.id, role: { $in: ['volunteer', 'responder'] } },
      { $set: { availability } },
      { new: true }
    ).select('-passwordHash');
    if (!volunteer) {
      return res.status(404).json({ success: false, message: 'Responder not found.' });
    }
    await recordAuditLog({
      admin: req.user,
      action: 'RESPONDER_AVAILABILITY_UPDATED',
      details: { responderId: volunteer._id, responderName: volunteer.name, availability },
    });
    emitToAdmins('responder:availability', {
      responderId: volunteer._id,
      availability,
    });
    res.json({ success: true, message: `Availability updated to ${availability}.`, volunteer: volunteer.toSafeJSON() });
  } catch (err) {
    next(err);
  }
};

export const getResponseAnalytics = async (req, res, next) => {
  try {
    const scope = req.query.includeDemo === 'false' ? { isDemo: false } : {};
    const [assignments, responders, unassignedCriticalCount] = await Promise.all([
      Assignment.find(scope).lean(),
      User.find({ role: { $in: ['volunteer', 'responder'] }, isActive: true }).select('availability').lean(),
      Incident.countDocuments({
        ...scope,
        severity: 'Critical',
        incidentStatus: { $nin: ['Resolved', 'Rejected'] },
        'assignedVolunteers.0': { $exists: false },
      }),
    ]);

    const avg = (arr) =>
      arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

    const acceptMins = assignments
      .filter((a) => a.assignedAt && a.respondedAt)
      .map((a) => Math.max(0, (new Date(a.respondedAt) - new Date(a.assignedAt)) / 60000));
    const responseMins = assignments
      .filter((a) => a.assignedAt && (a.arrivedAt || a.startedAt))
      .map((a) => Math.max(0, (new Date(a.arrivedAt || a.startedAt) - new Date(a.assignedAt)) / 60000));
    const resolveHrs = assignments
      .filter((a) => a.assignedAt && a.completedAt)
      .map((a) => Math.max(0, (new Date(a.completedAt) - new Date(a.assignedAt)) / 36e5));

    const totalResponders = responders.length;
    const busyCount = responders.filter((r) => r.availability === 'busy').length;
    const activeAssignments = assignments.filter((a) =>
      ['pending', 'accepted', 'in_progress', 'arrived'].includes(a.status)
    ).length;

    res.json({
      success: true,
      metrics: {
        totalResponders,
        availableResponders: responders.filter((r) => r.availability === 'available').length,
        busyResponders: busyCount,
        offlineResponders: responders.filter((r) => r.availability === 'offline').length,
        pendingAssignments: assignments.filter((a) => a.status === 'pending').length,
        activeAssignments,
        completedAssignments: assignments.filter((a) => a.status === 'completed').length,
        declinedAssignments: assignments.filter((a) => a.status === 'declined').length,
        reassignedAssignments: assignments.filter((a) => a.status === 'reassigned').length,
        unassignedCriticalCount,
        responderUtilizationPct: totalResponders ? Math.round((Math.min(activeAssignments, totalResponders) / totalResponders) * 100) : null,
        avgAcceptanceMinutes: avg(acceptMins),
        avgResponseMinutes: avg(responseMins),
        avgResolutionHours: avg(resolveHrs),
      },
      sampleSizes: {
        acceptance: acceptMins.length,
        response: responseMins.length,
        resolution: resolveHrs.length,
      },
      note: 'Null metrics indicate insufficient recorded timestamp pairs in MongoDB — no fake historical values are generated.',
    });
  } catch (err) {
    next(err);
  }
};

export const generateIncidentResponsePlan = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }
    const plan = await generateResponsePlanWithAI(incident);
    incident.latestResponsePlan = plan;
    incident.aiAnalysisHistory.push({
      kind: 'response_plan',
      provider: plan.provider,
      model: plan.model || '',
      analysisVersion: '2.0',
      summary: `Generated response plan targeting ${plan.recommendedDepartment || 'Disaster Management Desk'}.`,
      payload: { recommendedDepartment: plan.recommendedDepartment, checklistCount: (plan.checklist || []).length },
      actorName: req.user.name,
      actorRole: req.user.role,
      createdAt: plan.generatedAt || new Date(),
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'RESPONSE_PLAN_GENERATED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { provider: plan.provider, model: plan.model, recommendedDepartment: plan.recommendedDepartment },
      isDemo: incident.isDemo,
    });
    res.json({ success: true, plan, incident });
  } catch (err) {
    next(err);
  }
};

export const checkIncidentDuplicates = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const coords =
      incident.coordinates?.coordinates?.length === 2
        ? incident.coordinates.coordinates
        : null;

    const freshMatches = await detectPotentialDuplicates({
      excludeId: incident._id,
      title: incident.title,
      description: incident.description,
      category: incident.category,
      coordinates: coords,
      address: incident.address,
      referenceTime: incident.createdAt,
      isDemo: incident.isDemo,
    });

    // Preserve prior human review decisions on any already-reviewed candidate
    const existingByReportId = new Map(
      (incident.relatedReports || []).map((r) => [r.reportId, r.toObject ? r.toObject() : r])
    );

    const merged = freshMatches.map((m) => {
      const prev = existingByReportId.get(m.reportId);
      if (prev && prev.reviewStatus && prev.reviewStatus !== 'pending_review') {
        return {
          ...m,
          reviewStatus: prev.reviewStatus,
          reviewReason: prev.reviewReason || '',
          reviewedBy: prev.reviewedBy || null,
          reviewedAt: prev.reviewedAt || null,
        };
      }
      return m;
    });

    for (const [repId, prev] of existingByReportId.entries()) {
      if (!merged.some((m) => m.reportId === repId) && prev.reviewStatus !== 'pending_review') {
        merged.push(prev);
      }
    }

    incident.relatedReports = merged;
    incident.aiAnalysisHistory.push({
      kind: 'duplicate_check',
      provider: freshMatches.some((d) => d.detectionSource === 'groq') ? 'hybrid' : 'fallback_rules',
      model: freshMatches.some((d) => d.detectionSource === 'groq') ? 'groq-hybrid-v2' : 'heuristic-v2',
      analysisVersion: '2.0',
      summary: `Duplicate scan found ${freshMatches.length} candidate(s) (prior human decisions preserved).`,
      payload: { candidateCount: freshMatches.length, candidateIds: freshMatches.map((d) => d.reportId) },
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'DUPLICATE_CHECKED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { candidateCount: freshMatches.length, candidateIds: freshMatches.map((d) => d.reportId) },
      isDemo: incident.isDemo,
    });

    const populated = await Incident.findById(incident._id).populate(
      'relatedReports.incidentId',
      'reportId title description category severity verificationStatus incidentStatus address coordinates imageUrls videoUrls isDemo createdAt'
    );

    res.json({
      success: true,
      matches: populated.relatedReports,
      incident: populated,
      note: 'Potential duplicates require human review and are never auto-merged or deleted.',
    });
  } catch (err) {
    next(err);
  }
};

export const reviewDuplicateCandidate = async (req, res, next) => {
  try {
    const { candidateReportId, decision, reason } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const entry = (incident.relatedReports || []).find((r) => r.reportId === candidateReportId);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Candidate duplicate link not found on this incident.' });
    }

    entry.reviewStatus = decision;
    entry.reviewReason = reason;
    entry.reviewedBy = req.user._id;
    entry.reviewedAt = new Date();

    incident.timeline.push({
      event: decision === 'confirmed_duplicate' ? 'Duplicate Confirmed by Admin' : 'Marked as Separate Incident',
      detail: `${candidateReportId}: ${reason}`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    incident.aiAnalysisHistory.push({
      kind: 'duplicate_check',
      provider: 'none',
      model: 'human-review',
      summary: `Admin marked ${candidateReportId} as ${decision === 'confirmed_duplicate' ? 'confirmed duplicate' : 'separate incident'}.`,
      payload: { candidateReportId, decision, reason },
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'DUPLICATE_REVIEWED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { candidateReportId, decision, reason },
      isDemo: incident.isDemo,
    });

    const populated = await Incident.findById(incident._id).populate(
      'relatedReports.incidentId',
      'reportId title description category severity verificationStatus incidentStatus address coordinates imageUrls videoUrls isDemo createdAt'
    );

    res.json({
      success: true,
      message:
        decision === 'confirmed_duplicate'
          ? `${candidateReportId} confirmed as duplicate (original record preserved).`
          : `${candidateReportId} marked as separate incident.`,
      incident: populated,
    });
  } catch (err) {
    next(err);
  }
};

export const analyzeIncidentEvidence = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const evidenceAnalysis = await analyzeImageEvidenceWithAI({ incident });
    incident.evidenceAnalysis = evidenceAnalysis;
    incident.aiAnalysisHistory.push({
      kind: 'evidence_analysis',
      provider: evidenceAnalysis.provider,
      model: evidenceAnalysis.model || '',
      analysisVersion: '2.0',
      summary: evidenceAnalysis.supported
        ? 'Evidence vision analysis hook executed.'
        : 'Metadata-only evidence check (no vision model configured on active Groq account).',
      payload: {
        supported: evidenceAnalysis.supported,
        status: evidenceAnalysis.status,
        metadataSummary: evidenceAnalysis.metadataSummary,
      },
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'EVIDENCE_ANALYZED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { supported: evidenceAnalysis.supported, status: evidenceAnalysis.status },
      isDemo: incident.isDemo,
    });

    res.json({ success: true, evidenceAnalysis, incident });
  } catch (err) {
    next(err);
  }
};

export const generateIncidentClarifications = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const clarifications = await generateClarificationQuestionsWithAI({ incident });
    incident.aiAnalysisHistory.push({
      kind: 'clarification_questions',
      provider: clarifications.provider,
      model: clarifications.model || '',
      analysisVersion: '2.0',
      summary: `Generated ${clarifications.questions.length} clarification question(s).`,
      payload: clarifications,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'CLARIFICATION_QUESTIONS_GENERATED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { provider: clarifications.provider, count: clarifications.questions.length },
      isDemo: incident.isDemo,
    });

    res.json({ success: true, clarifications, incident });
  } catch (err) {
    next(err);
  }
};

export const approveIncidentPriority = async (req, res, next) => {
  try {
    const { priority, note } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const previous = incident.approvedPriority || null;
    incident.approvedPriority = priority;
    incident.priorityRecommendation = {
      ...(evaluateIncidentPriority({ incident })),
      adminApprovedPriority: priority,
    };
    incident.timeline.push({
      event: `Priority Approved: ${priority}`,
      detail: note || `Administrator set approved priority (previous: ${previous || 'unset'}).`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    incident.aiAnalysisHistory.push({
      kind: 'priority_evaluation',
      provider: 'none',
      model: 'human-decision',
      suggestedPriority: incident.priorityRecommendation.suggestedPriority,
      summary: `Admin approved priority ${priority} (AI suggested ${incident.priorityRecommendation.suggestedPriority}).`,
      payload: { previous, approved: priority, note },
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await recordAuditLog({
      admin: req.user,
      action: 'PRIORITY_APPROVED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { from: previous, to: priority, note },
      isDemo: incident.isDemo,
    });

    res.json({ success: true, message: `Approved priority set to ${priority}.`, incident });
  } catch (err) {
    next(err);
  }
};
