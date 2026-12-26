import crypto from 'crypto';
import fs from 'fs';
import { EmergencyFacility } from '../models/EmergencyFacility.js';
import { Incident, INCIDENT_STATUSES } from '../models/Incident.js';
import { analyzeIncidentWithAI, evaluateIncidentPriority } from '../services/groqService.js';
import { isAdminRole } from '../middleware/auth.js';
import { detectPotentialDuplicates } from '../services/duplicateService.js';
import { detectSuspiciousSignals } from '../services/suspiciousService.js';
import {
  createAndEmitNotification,
  emitToAdmins,
  notifyAllAdmins,
} from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';

const generateReportId = (isDemo = false) => {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return isDemo ? `CS-DEMO-${datePart}-${rand}` : `CS-${datePart}-${rand}`;
};

const parsePagination = (query) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

export const createIncident = async (req, res, next) => {
  try {
    const {
      title,
      category,
      description,
      address,
      contactDetails,
      latitude,
      longitude,
      coordinateSource,
      isDemo,
      isSos,
      isAnonymous,
    } = req.body;

    const uploaded = req.files || [];
    const imageUrls = uploaded
      .filter((f) => f.mimetype.startsWith('image/'))
      .map((f) => `/uploads/${f.filename}`);
    const videoUrls = uploaded
      .filter((f) => f.mimetype.startsWith('video/'))
      .map((f) => `/uploads/${f.filename}`);
    const mediaIntegrity = uploaded.map((f) => {
      let sha256 = '';
      try {
        sha256 = crypto.createHash('sha256').update(fs.readFileSync(f.path)).digest('hex');
      } catch {
        sha256 = 'unavailable';
      }
      return {
        url: `/uploads/${f.filename}`,
        sha256,
        mimeType: f.mimetype,
        sizeBytes: f.size,
      };
    });

    const hasCoords =
      typeof latitude === 'number' &&
      !Number.isNaN(latitude) &&
      typeof longitude === 'number' &&
      !Number.isNaN(longitude);

    const coordsPair = hasCoords ? [longitude, latitude] : null;
    const reportId = generateReportId(Boolean(isDemo));

    // Step 1: Save original report first so citizen data is never lost if AI times out
    const incident = await Incident.create({
      reportId,
      title,
      category,
      description,
      address: address || '',
      contactDetails: contactDetails || '',
      imageUrls,
      videoUrls,
      mediaIntegrity,
      isSos: Boolean(isSos),
      isAnonymous: Boolean(isAnonymous),
      ...(hasCoords
        ? {
            coordinates: { type: 'Point', coordinates: coordsPair },
            coordinateSource: coordinateSource === 'gps' ? 'gps' : 'map_picker',
          }
        : {
            coordinateSource: 'none',
          }),
      severity: 'Medium',
      severitySource: 'ai_preliminary',
      verificationStatus: 'Pending',
      incidentStatus: 'Submitted',
      reportedBy: req.user._id,
      isDemo: Boolean(isDemo),
      timeline: [
        {
          event: isSos ? 'SOS Report Submitted' : 'Incident Submitted',
          detail: `Report ${reportId} recorded for category ${category}.`,
          actorName: req.user.name,
          actorRole: req.user.role,
        },
      ],
    });

    // Step 2: Run AI analysis (Groq API with transparent fallback) + suspicious review signals
    const [aiResult, suspiciousFlags] = await Promise.all([
      analyzeIncidentWithAI({
        title,
        description,
        categoryHint: category,
        address,
      }),
      detectSuspiciousSignals({
        userId: req.user._id,
        excludeId: incident._id,
        title,
        description,
        category,
        isDemo: Boolean(isDemo),
      }),
    ]);

    // Step 3: Run duplicate detection (geospatial + category + time + text/AI)
    const duplicates = await detectPotentialDuplicates({
      excludeId: incident._id,
      title,
      description,
      category: aiResult.category || category,
      coordinates: coordsPair,
      address,
      isDemo: Boolean(isDemo),
    });

    // Step 4: Save AI analysis, priority recommendation, history & candidate duplicate links (never deleting reports)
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
    incident.language = aiResult.detectedLanguage || 'unknown';
    incident.severity = aiResult.severity || 'Medium';
    incident.aiConfidence = aiResult.confidence;
    incident.aiSummary = aiResult.summary;
    incident.relatedReports = duplicates;
    incident.suspiciousFlags = suspiciousFlags;
    incident.aiAnalysisHistory.push({
      kind: 'classification',
      provider: aiResult.provider,
      model: aiResult.model || '',
      analysisVersion: aiResult.analysisVersion || '2.0',
      suggestedCategory: aiResult.category || '',
      suggestedSeverity: aiResult.severity || '',
      suggestedPriority: aiResult.suggestedPriority || '',
      confidence: aiResult.confidence ?? null,
      summary: aiResult.summary || '',
      payload: {
        subcategory: aiResult.subcategory || '',
        urgencyIndicators: aiResult.urgencyIndicators || [],
        potentialHazards: aiResult.potentialHazards || [],
        missingInfo: aiResult.missingInfo || [],
        recommendedDepartment: aiResult.recommendedDepartment || '',
        fallbackReason: aiResult.fallbackReason || '',
      },
      actorName: 'CivicShield AI',
      actorRole: 'ai',
      createdAt: aiResult.analyzedAt || new Date(),
    });
    if (duplicates.length) {
      incident.aiAnalysisHistory.push({
        kind: 'duplicate_check',
        provider: duplicates.some((d) => d.detectionSource === 'groq') ? 'hybrid' : 'fallback_rules',
        model: duplicates.some((d) => d.detectionSource === 'groq') ? incident.aiAnalysis.model : 'heuristic-v2',
        analysisVersion: '2.0',
        summary: `Flagged ${duplicates.length} candidate duplicate(s) for human review.`,
        payload: { candidates: duplicates.map((d) => ({ reportId: d.reportId, score: d.similarityScore, distanceMeters: d.distanceMeters })) },
        actorName: 'Duplicate Engine',
        actorRole: 'system',
      });
    }
    incident.timeline.push({
      event: 'AI Triage Completed',
      detail: `Preliminary ${aiResult.severity} (${aiResult.provider === 'groq' ? `Groq ${aiResult.model}` : 'rule-based fallback'}). Requires human verification.`,
      actorName: 'CivicShield AI',
      actorRole: 'ai',
    });
    if (duplicates.length) {
      incident.timeline.push({
        event: 'Related Reports Linked',
        detail: `${duplicates.length} candidate duplicate(s) linked for administrator review.`,
        actorName: 'Duplicate Engine',
        actorRole: 'system',
      });
    }
    await incident.save();

    // Step 5: Notify admins in real-time & persist notification
    await notifyAllAdmins({
      title: `${aiResult.severity} Report: ${category}${isDemo ? ' [DEMO]' : ''}`,
      message: `${reportId} — ${title}. Awaiting human verification.${
        duplicates.length ? ` (${duplicates.length} possible duplicate(s) flagged)` : ''
      }`,
      type: 'incident_submitted',
      relatedIncidentId: incident._id,
      relatedReportId: reportId,
      isDemo: Boolean(isDemo),
    });

    emitToAdmins('incident:new', {
      incident: {
        _id: incident._id,
        reportId: incident.reportId,
        title: incident.title,
        category: incident.category,
        severity: incident.severity,
        verificationStatus: incident.verificationStatus,
        incidentStatus: incident.incidentStatus,
        coordinates: incident.coordinates,
        createdAt: incident.createdAt,
        isDemo: incident.isDemo,
        duplicateCount: duplicates.length,
      },
    });

    const populated = await Incident.findById(incident._id).populate(
      'reportedBy',
      'name email role'
    );

    res.status(201).json({
      success: true,
      message:
        'Emergency report submitted. Preliminary AI assessment completed and awaiting administrator verification.',
      reportId: incident.reportId,
      incident: populated,
      duplicateCount: duplicates.length,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Public / authenticated list of incidents.
 * Non-admins see only Verified public incidents (unless querying their own via /my-reports).
 */
export const getIncidents = async (req, res, next) => {
  try {
    const {
      category,
      severity,
      verificationStatus,
      incidentStatus,
      search,
      dateFrom,
      dateTo,
      includeDemo,
    } = req.query;

    const filter = {};

    const isAdmin = req.user && req.user.role === 'admin';
    if (!isAdmin) {
      filter.verificationStatus = 'Verified';
    } else if (verificationStatus) {
      filter.verificationStatus = verificationStatus;
    }

    if (category) filter.category = category;
    if (severity) filter.severity = severity;
    if (incidentStatus) filter.incidentStatus = incidentStatus;

    if (includeDemo === 'false') {
      filter.isDemo = false;
    } else if (includeDemo === 'only') {
      filter.isDemo = true;
    }

    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { reportId: regex },
        { title: regex },
        { description: regex },
        { address: regex },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query);

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select(isAdmin ? '' : '-contactDetails -adminNotes')
        .populate('reportedBy', isAdmin ? 'name email phone role' : 'name')
        .populate('assignedVolunteers', 'name email availability'),
      Incident.countDocuments(filter),
    ]);

    const sanitizedIncidents = isAdmin
      ? incidents
      : incidents.map((doc) => {
          const obj = doc.toObject ? doc.toObject() : { ...doc };
          if (obj.isAnonymous) {
            obj.reportedBy = { name: 'Anonymous Citizen' };
          }
          return obj;
        });

    res.json({
      success: true,
      incidents: sanitizedIncidents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const getPublicVerifiedIncidents = async (req, res, next) => {
  try {
    const { category, severity, includeDemo } = req.query;
    const filter = {
      verificationStatus: 'Verified',
    };
    if (category) filter.category = category;
    if (severity) filter.severity = severity;
    if (includeDemo === 'false') filter.isDemo = false;

    const incidents = await Incident.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .select(
        'reportId title category description address coordinates coordinateSource severity severitySource aiSummary verificationStatus incidentStatus imageUrls isDemo createdAt updatedAt'
      );

    res.json({
      success: true,
      incidents,
      disclaimer:
        'Only administrator-verified incidents with stored coordinates are shown. Absence of reports does not guarantee a route is safe.',
    });
  } catch (err) {
    next(err);
  }
};

export const getMyReports = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { reportedBy: req.user._id };

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('assignedVolunteers', 'name availability'),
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

export const getNearbyIncidents = async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const maxDistance = Math.min(25000, Math.max(500, Number(req.query.radiusMeters) || 5000));
    const includeDemo = req.query.includeDemo !== 'false';

    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        message: 'Valid lat and lng query parameters are required.',
      });
    }

    const filter = {
      verificationStatus: 'Verified',
      ...(includeDemo ? {} : { isDemo: false }),
      coordinates: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: maxDistance,
        },
      },
    };

    const incidents = await Incident.find(filter)
      .limit(50)
      .select(
        'reportId title description category address coordinates severity severitySource verificationStatus incidentStatus imageUrls aiSummary isDemo createdAt'
      );

    res.json({
      success: true,
      incidents,
      radiusMeters: maxDistance,
      disclaimer:
        'Only verified incidents with stored coordinates are displayed. Absence of incidents does not certify any area or route as safe.',
    });
  } catch (err) {
    next(err);
  }
};

export const getIncidentById = async (req, res, next) => {
  try {
    const query = req.params.id.startsWith('CS-')
      ? { reportId: req.params.id }
      : { _id: req.params.id };

    const incident = await Incident.findOne(query)
      .populate('reportedBy', 'name email role phone')
      .populate('verifiedBy', 'name email')
      .populate('assignedVolunteers', 'name email phone skills availability')
      .populate(
        'relatedReports.incidentId',
        'reportId title description category severity verificationStatus incidentStatus address coordinates imageUrls videoUrls isDemo createdAt'
      );

    if (!incident) {
      return res.status(404).json({
        success: false,
        message: 'Incident report not found.',
      });
    }

    const isOwner = incident.reportedBy?._id?.toString() === req.user._id.toString();
    const isAdmin = isAdminRole(req.user.role);
    const isAssignedVolunteer =
      req.user.role === 'volunteer' &&
      incident.assignedVolunteers.some((v) => v._id.toString() === req.user._id.toString());

    if (!isOwner && !isAdmin && !isAssignedVolunteer && incident.verificationStatus !== 'Verified') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorised to view this unverified report.',
      });
    }

    const resultIncident = incident.toObject ? incident.toObject() : { ...incident };
    if (resultIncident.isAnonymous && !isAdmin && !isOwner) {
      resultIncident.reportedBy = { name: 'Anonymous Citizen' };
      delete resultIncident.contactDetails;
    }

    res.json({
      success: true,
      incident: resultIncident,
    });
  } catch (err) {
    next(err);
  }
};

export const updateIncidentStatus = async (req, res, next) => {
  try {
    const { incidentStatus, note } = req.body;
    if (!INCIDENT_STATUSES.includes(incidentStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid incident status.' });
    }

    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    const previousStatus = incident.incidentStatus;
    incident.incidentStatus = incidentStatus;
    if (incidentStatus === 'Resolved' && !incident.resolvedAt) {
      incident.resolvedAt = new Date();
    }
    incident.timeline.push({
      event: `Status: ${incidentStatus}`,
      detail: note || `Moved from ${previousStatus} to ${incidentStatus}.`,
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
      action: incidentStatus === 'Resolved' ? 'INCIDENT_RESOLVED' : 'STATUS_UPDATED',
      incidentId: incident._id,
      reportId: incident.reportId,
      details: { from: previousStatus, to: incidentStatus, note },
      isDemo: incident.isDemo,
    });

    await createAndEmitNotification({
      recipientId: incident.reportedBy,
      title:
        incidentStatus === 'Resolved'
          ? `Incident Resolved: ${incident.reportId}`
          : `Status Updated: ${incident.reportId}`,
      message: `Your report "${incident.title}" moved from ${previousStatus} to ${incidentStatus}.${
        note ? ` Note: ${note}` : ''
      }`,
      type: incidentStatus === 'Resolved' ? 'incident_resolved' : 'status_updated',
      relatedIncidentId: incident._id,
      relatedReportId: incident.reportId,
      isDemo: incident.isDemo,
    });

    emitToAdmins('incident:updated', {
      incidentId: incident._id,
      reportId: incident.reportId,
      incidentStatus,
    });

    res.json({
      success: true,
      message: `Incident status updated to ${incidentStatus}.`,
      incident,
    });
  } catch (err) {
    next(err);
  }
};

export const addAdditionalEvidence = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }
    const isOwner = incident.reportedBy.toString() === req.user._id.toString();
    const isAdmin = ['admin', 'super_admin', 'department_admin'].includes(req.user.role);
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Only the reporter or an admin can submit additional evidence.' });
    }

    const files = (req.files || []).filter((f) => f.mimetype.startsWith('image/'));
    const imageUrls = files.map((f) => `/uploads/${f.filename}`);
    const note = String(req.body.note || '').trim().slice(0, 600);

    if (!note && !imageUrls.length) {
      return res.status(400).json({ success: false, message: 'Provide a note or at least one image.' });
    }

    incident.evidenceSubmissions.push({
      note,
      imageUrls,
      submittedBy: req.user._id,
    });
    if (imageUrls.length) incident.imageUrls.push(...imageUrls);
    incident.timeline.push({
      event: 'Additional Evidence Submitted',
      detail: note || `${imageUrls.length} photo(s) attached.`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    emitToAdmins('incident:updated', {
      incidentId: incident._id,
      reportId: incident.reportId,
    });

    res.status(201).json({
      success: true,
      message: 'Additional evidence attached to report.',
      incident,
    });
  } catch (err) {
    next(err);
  }
};

export const replyToEvidenceRequest = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }
    const isOwner = incident.reportedBy.toString() === req.user._id.toString();
    const isAdmin = isAdminRole(req.user.role);
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Only the reporter or an admin can respond to this clarification request.' });
    }

    const evReq = incident.evidenceRequests.id(req.params.requestId);
    if (!evReq) {
      return res.status(404).json({ success: false, message: 'Clarification request not found.' });
    }

    const replyText = String(req.body.reply || '').trim().slice(0, 1500);
    const files = (req.files || []).filter((f) => f.mimetype.startsWith('image/'));
    const attachmentUrls = files.map((f) => `/uploads/${f.filename}`);

    if (!replyText && !attachmentUrls.length) {
      return res.status(400).json({ success: false, message: 'Provide a reply message or attach a photo.' });
    }

    evReq.citizenReply = replyText;
    evReq.repliedAt = new Date();
    evReq.status = 'answered';
    if (attachmentUrls.length) {
      evReq.attachmentUrls.push(...attachmentUrls);
      incident.imageUrls.push(...attachmentUrls);
    }

    incident.timeline.push({
      event: 'Clarification Provided by Citizen',
      detail: replyText || `${attachmentUrls.length} photo(s) submitted in response to admin request.`,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    await incident.save();

    await notifyAllAdmins({
      title: `Clarification Received: ${incident.reportId}`,
      message: `${req.user.name} answered the clarification request for "${incident.title}".`,
      type: 'status_updated',
      relatedIncidentId: incident._id,
      relatedReportId: incident.reportId,
      isDemo: incident.isDemo,
    });

    emitToAdmins('incident:updated', {
      incidentId: incident._id,
      reportId: incident.reportId,
    });

    res.json({
      success: true,
      message: 'Clarification submitted and administrators notified.',
      incident,
    });
  } catch (err) {
    next(err);
  }
};

const FACILITY_MATCH_BY_CATEGORY = {
  Flood: ['Shelter', 'Community centre', 'NGO', 'Hospital'],
  Fire: ['Fire station', 'Hospital', 'Ambulance', 'Police station'],
  'Road accident': ['Hospital', 'Ambulance', 'Police station'],
  'Medical emergency': ['Hospital', 'Ambulance', 'Blood bank'],
  'Road blockage': ['Police station', 'Community centre'],
  'Fallen tree': ['Community centre', 'Fire station'],
  'Infrastructure damage': ['Community centre', 'NGO', 'Shelter'],
  Other: ['Community centre', 'Police station', 'Hospital'],
};

export const getRecommendedResources = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id).select('category coordinates isDemo');
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const preferredCategories = FACILITY_MATCH_BY_CATEGORY[incident.category] || ['Shelter', 'Hospital'];
    const facilities = await EmergencyFacility.find({
      verificationStatus: 'Verified',
      category: { $in: preferredCategories },
    })
      .limit(8)
      .select('name category address city phone operatingHours coordinates verificationStatus isDemo');

    res.json({
      success: true,
      facilities,
      note: 'Recommendations match verified directory entries by incident category. Availability is not live-confirmed.',
    });
  } catch (err) {
    next(err);
  }
};
