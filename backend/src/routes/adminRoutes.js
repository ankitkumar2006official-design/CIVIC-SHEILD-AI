import { Router } from 'express';
import {
  getDashboardOverview,
  getAdminIncidents,
  verifyIncident,
  updateSeverity,
  addAdminNote,
  getAnalytics,
  getVolunteers,
  getUsers,
  toggleUserStatus,
  createAssignment,
  getAdminAssignments,
  getAuditLogs,
  broadcastAdminNotification,
  getVolunteerRecommendations,
  exportIncidentsCsv,
  mergeDuplicateIncident,
  getPriorityQueue,
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  verifyIncidentSchema,
  updateSeveritySchema,
  addAdminNoteSchema,
  createAssignmentSchema,
  updateUserStatusSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardOverview);
router.get('/incidents', getAdminIncidents);
router.patch('/incidents/:id/verify', validate(verifyIncidentSchema), verifyIncident);
router.patch('/incidents/:id/severity', validate(updateSeveritySchema), updateSeverity);
router.post('/incidents/:id/notes', validate(addAdminNoteSchema), addAdminNote);
router.get('/incidents/:id/recommendations', getVolunteerRecommendations);
router.post('/incidents/:id/merge', mergeDuplicateIncident);
router.get('/priority-queue', getPriorityQueue);
router.get('/export/csv', exportIncidentsCsv);
router.get('/analytics', getAnalytics);
router.get('/volunteers', getVolunteers);
router.get('/users', getUsers);
router.patch('/users/:id/status', validate(updateUserStatusSchema), toggleUserStatus);
router.get('/assignments', getAdminAssignments);
router.post('/assignments', validate(createAssignmentSchema), createAssignment);
router.get('/audit-logs', getAuditLogs);
router.post('/notifications/broadcast', broadcastAdminNotification);

export default router;
