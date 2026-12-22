import { Assignment } from '../models/Assignment.js';
import { Incident } from '../models/Incident.js';
import {
  createAndEmitNotification,
  emitToAdmins,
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
    const { status, volunteerNotes } = req.body;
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
      accepted: ['in_progress', 'completed', 'declined'],
      in_progress: ['completed'],
      completed: [],
      declined: [],
    };

    if (!allowedTransitions[assignment.status]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition assignment from "${assignment.status}" to "${status}".`,
      });
    }

    assignment.status = status;
    if (volunteerNotes) assignment.volunteerNotes = volunteerNotes;
    if (status === 'accepted' || status === 'declined') {
      assignment.respondedAt = new Date();
    }
    if (status === 'completed') {
      assignment.completedAt = new Date();
    }
    await assignment.save();

    const incident = assignment.incidentId;
    if (incident) {
      if (status === 'in_progress' && ['Assigned', 'Verified'].includes(incident.incidentStatus)) {
        incident.incidentStatus = 'In Progress';
        await incident.save();
      }

      const typeMap = {
        accepted: 'assignment_accepted',
        declined: 'assignment_declined',
        in_progress: 'status_updated',
        completed: 'status_updated',
      };

      await notifyAllAdmins({
        title: `Volunteer ${status.replace('_', ' ')}: ${incident.reportId}`,
        message: `${req.user.name} marked assignment for "${incident.title}" as ${status.replace('_', ' ')}.${
          volunteerNotes ? ` Note: ${volunteerNotes}` : ''
        }`,
        type: typeMap[status] || 'status_updated',
        relatedIncidentId: incident._id,
        relatedReportId: incident.reportId,
        isDemo: incident.isDemo,
      });

      if (status === 'accepted' || status === 'completed') {
        await createAndEmitNotification({
          recipientId: incident.reportedBy,
          title:
            status === 'accepted'
              ? `Volunteer Accepted: ${incident.reportId}`
              : `Volunteer Completed Task: ${incident.reportId}`,
          message:
            status === 'accepted'
              ? `A volunteer has accepted the assistance task for "${incident.title}".`
              : `A volunteer completed their assigned support task for "${incident.title}". Pending final admin closure.`,
          type: typeMap[status],
          relatedIncidentId: incident._id,
          relatedReportId: incident.reportId,
          isDemo: incident.isDemo,
        });
      }

      emitToAdmins('assignment:updated', {
        assignmentId: assignment._id,
        incidentId: incident._id,
        reportId: incident.reportId,
        status,
        volunteerName: req.user.name,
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
      Assignment.countDocuments({ volunteerId: req.user._id, status: { $in: ['accepted', 'in_progress'] } }),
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
