import { Assignment } from '../models/Assignment.js';
import {
  createAndEmitNotification,
  emitToAdmins,
  emitToRoom,
  notifyAllAdmins,
} from '../services/notificationService.js';

export const getVolunteerAssignments = async (req, res, next) => {
  try {
    const filter = { volunteerId: req.user._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const assignments = await Assignment.find(filter)
      .sort({ createdAt: -1 })
      .populate(
        'incidentId',
        'reportId title description category address coordinates severity severitySource aiSummary imageUrls verificationStatus incidentStatus isDemo createdAt'
      )
      .populate('assignedBy', 'name email');

    res.json({
      success: true,
      assignments,
    });
  } catch (err) {
    next(err);
  }
};

export const updateVolunteerAssignment = async (req, res, next) => {
  try {
    const { status, volunteerNotes, declineReason, resolutionSummary } = req.body;
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      volunteerId: req.user._id,
    }).populate('incidentId');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found or not assigned to you.',
      });
    }

    const allowedTransitions = {
      pending: ['accepted', 'declined'],
      accepted: ['in_progress', 'arrived', 'completed', 'declined'],
      in_progress: ['arrived', 'completed'],
      arrived: ['completed'],
      completed: [],
      declined: [],
      reassigned: [],
    };

    if (!allowedTransitions[assignment.status]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition assignment from "${assignment.status}" to "${status}".`,
      });
    }

    if (status === 'declined' && !String(declineReason || '').trim()) {
      return res.status(400).json({
        success: false,
        message: 'A reason is required when declining an assignment.',
      });
    }

    const now = new Date();
    assignment.status = status;
    if (volunteerNotes) assignment.volunteerNotes = volunteerNotes;
    if (status === 'declined') assignment.declineReason = declineReason.trim();
    if (status === 'completed' && resolutionSummary) {
      assignment.resolutionSummary = resolutionSummary.trim();
    }
    if (status === 'accepted' || status === 'declined') {
      assignment.respondedAt = now;
    }
    if (status === 'in_progress' && !assignment.startedAt) {
      assignment.startedAt = now;
    }
    if (status === 'arrived') {
      if (!assignment.startedAt) assignment.startedAt = now;
      assignment.arrivedAt = now;
    }
    if (status === 'completed') {
      assignment.completedAt = now;
    }
    await assignment.save();

    const incident = assignment.incidentId;
    if (incident) {
      const timelineLabels = {
        accepted: 'Responder Accepted Assignment',
        declined: 'Responder Declined Assignment',
        in_progress: 'Response Started',
        arrived: 'Responder Arrived On Site',
        completed: 'Responder Completed Task',
      };

      incident.timeline.push({
        event: timelineLabels[status] || `Assignment ${status}`,
        detail:
          status === 'declined'
            ? `${req.user.name} declined. Reason: ${assignment.declineReason}`
            : status === 'completed' && resolutionSummary
            ? `${req.user.name} submitted resolution: ${resolutionSummary.trim()}`
            : volunteerNotes || `${req.user.name} marked assignment as ${status.replace('_', ' ')}.`,
        actorName: req.user.name,
        actorRole: req.user.role,
      });

      if (['in_progress', 'arrived'].includes(status) && ['Assigned', 'Verified'].includes(incident.incidentStatus)) {
        incident.incidentStatus = 'In Progress';
      }
      await incident.save();

      const typeMap = {
        accepted: 'assignment_accepted',
        declined: 'assignment_declined',
        in_progress: 'status_updated',
        arrived: 'status_updated',
        completed: 'status_updated',
      };

      await notifyAllAdmins({
        title: `Responder ${status.replace('_', ' ')}: ${incident.reportId}`,
        message: `${req.user.name} marked assignment for "${incident.title}" as ${status.replace('_', ' ')}.${
          declineReason ? ` Reason: ${declineReason}` : volunteerNotes ? ` Note: ${volunteerNotes}` : ''
        }`,
        type: typeMap[status] || 'status_updated',
        relatedIncidentId: incident._id,
        relatedReportId: incident.reportId,
        isDemo: incident.isDemo,
      });

      const citizenMessages = {
        accepted: `A responder has accepted the assistance request for "${incident.title}".`,
        declined: `A responder declined the request for "${incident.title}". Administrators will review reassignment.`,
        in_progress: `Response is now in progress for "${incident.title}".`,
        arrived: `A responder has reported arrival for "${incident.title}".`,
        completed: `A responder completed their support task for "${incident.title}". Pending final admin closure.`,
      };

      await createAndEmitNotification({
        recipientId: incident.reportedBy,
        title: `${timelineLabels[status] || 'Status Update'}: ${incident.reportId}`,
        message: citizenMessages[status] || `Status updated for "${incident.title}".`,
        type: typeMap[status] || 'status_updated',
        relatedIncidentId: incident._id,
        relatedReportId: incident.reportId,
        isDemo: incident.isDemo,
      });

      // Specific real-time events without exposing private user data
      const eventPayload = {
        assignmentId: assignment._id,
        incidentId: incident._id,
        reportId: incident.reportId,
        status,
        updatedAt: now.toISOString(),
      };
      const socketEventMap = {
        accepted: 'assignment:accepted',
        declined: 'assignment:declined',
        in_progress: 'assignment:progress',
        arrived: 'assignment:arrived',
        completed: 'assignment:completed',
      };
      const specificEvent = socketEventMap[status] || 'assignment:progress';
      emitToAdmins(specificEvent, { ...eventPayload, responderName: req.user.name });
      emitToAdmins('assignment:updated', { ...eventPayload, volunteerName: req.user.name });
      emitToRoom(`user:${incident.reportedBy.toString()}`, 'incident:status', {
        incidentId: incident._id,
        reportId: incident.reportId,
        incidentStatus: incident.incidentStatus,
        assignmentStatus: status,
        updatedAt: now.toISOString(),
      });
    }

    res.json({
      success: true,
      message: `Assignment marked as ${status.replace('_', ' ')}.`,
      assignment,
    });
  } catch (err) {
    next(err);
  }
};

export const getVolunteerProfile = async (req, res, next) => {
  try {
    const [pending, active, completed, declined] = await Promise.all([
      Assignment.countDocuments({ volunteerId: req.user._id, status: 'pending' }),
      Assignment.countDocuments({ volunteerId: req.user._id, status: { $in: ['accepted', 'in_progress', 'arrived'] } }),
      Assignment.countDocuments({ volunteerId: req.user._id, status: 'completed' }),
      Assignment.countDocuments({ volunteerId: req.user._id, status: 'declined' }),
    ]);

    res.json({
      success: true,
      profile: req.user.toSafeJSON(),
      stats: { pending, active, completed, declined },
    });
  } catch (err) {
    next(err);
  }
};
