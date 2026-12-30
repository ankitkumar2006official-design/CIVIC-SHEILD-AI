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
  updateUserRoles,
  getUserRoleHistory,
  createAssignment,
  getAdminAssignments,
  getAuditLogs,
  broadcastAdminNotification,
  getVolunteerRecommendations,
  exportIncidentsCsv,
  mergeDuplicateIncident,
  getPriorityQueue,
  acknowledgeIncident,
  requestAdditionalEvidence,
  assignDepartment,
  getSlaMetrics,
  getRelationshipGraph,
  exportAuditLogsCsv,
  reanalyzeIncidentWithAI,
  checkIncidentDuplicates,
  reviewDuplicateCandidate,
  analyzeIncidentEvidence,
  generateIncidentClarifications,
  approveIncidentPriority,
  reassignAssignment,
  updateVolunteerAvailability,
  getResponseAnalytics,
  generateIncidentResponsePlan,
} from '../controllers/adminController.js';
import {
  getDepartments,
  createDepartment,
  updateDepartment,
} from '../controllers/departmentController.js';
import { protect, authorize, guardDemoAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  verifyIncidentSchema,
  updateSeveritySchema,
  addAdminNoteSchema,
  createAssignmentSchema,
  reassignAssignmentSchema,
  updateAvailabilitySchema,
  updateUserStatusSchema,
  updateUserRolesSchema,
  duplicateReviewSchema,
  approvePrioritySchema,
} from '../validators/schemas.js';

const router = Router();

router.use(protect, authorize('admin'), guardDemoAdmin);

router.get('/dashboard', getDashboardOverview);
router.get('/incidents', getAdminIncidents);
router.patch('/incidents/:id/verify', validate(verifyIncidentSchema), verifyIncident);
router.patch('/incidents/:id/severity', validate(updateSeveritySchema), updateSeverity);
router.post('/incidents/:id/notes', validate(addAdminNoteSchema), addAdminNote);
router.get('/incidents/:id/recommendations', getVolunteerRecommendations);
router.post('/incidents/:id/merge', mergeDuplicateIncident);
router.post('/incidents/:id/acknowledge', acknowledgeIncident);
router.post('/incidents/:id/request-evidence', requestAdditionalEvidence);
router.patch('/incidents/:id/department', assignDepartment);
router.post('/incidents/:id/reanalyze', reanalyzeIncidentWithAI);
router.post('/incidents/:id/duplicates/check', checkIncidentDuplicates);
router.post('/incidents/:id/duplicates/review', validate(duplicateReviewSchema), reviewDuplicateCandidate);
router.post('/incidents/:id/evidence/analyze', analyzeIncidentEvidence);
router.post('/incidents/:id/clarification-questions', generateIncidentClarifications);
router.patch('/incidents/:id/priority', validate(approvePrioritySchema), approveIncidentPriority);
router.post('/incidents/:id/response-plan', generateIncidentResponsePlan);
router.patch('/volunteers/:id/availability', validate(updateAvailabilitySchema), updateVolunteerAvailability);
router.patch('/assignments/:id/reassign', validate(reassignAssignmentSchema), reassignAssignment);
router.get('/response-analytics', getResponseAnalytics);
router.get('/departments', getDepartments);
router.post('/departments', createDepartment);
router.patch('/departments/:id', updateDepartment);
router.get('/priority-queue', getPriorityQueue);
router.get('/export/csv', exportIncidentsCsv);
router.get('/analytics', getAnalytics);
router.get('/volunteers', getVolunteers);
router.get('/users', getUsers);
router.patch('/users/:id/status', validate(updateUserStatusSchema), toggleUserStatus);
router.patch('/users/:id/roles', validate(updateUserRolesSchema), updateUserRoles);
router.get('/users/:id/role-history', getUserRoleHistory);
router.get('/assignments', getAdminAssignments);
router.post('/assignments', validate(createAssignmentSchema), createAssignment);
router.get('/audit-logs', getAuditLogs);
router.get('/audit-logs/export/csv', exportAuditLogsCsv);
router.get('/sla', getSlaMetrics);
router.get('/relationship-graph', getRelationshipGraph);
router.post('/notifications/broadcast', broadcastAdminNotification);

export default router;
