import { z } from 'zod';
import {
  INCIDENT_CATEGORIES,
  SEVERITY_LEVELS,
  INCIDENT_STATUSES,
  VERIFICATION_STATUSES,
} from '../models/Incident.js';
import { ASSIGNMENT_STATUSES } from '../models/Assignment.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  // SECURITY: Users can NEVER self-assign admin role
  role: z.enum(['citizen', 'volunteer']).optional().default('citizen'),
  phone: z.string().trim().max(30).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  serviceArea: z.string().trim().max(120).optional().default(''),
  skills: z.array(z.string().trim().max(60)).max(15).optional().default([]),
});

export const adminBootstrapSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  requestedRole: z.enum(['citizen', 'volunteer', 'admin']).optional(),
});

export const switchRoleSchema = z.object({
  activeRole: z.enum(['citizen', 'volunteer', 'admin']),
});

export const updateUserRolesSchema = z.object({
  roles: z
    .array(
      z.enum([
        'citizen',
        'volunteer',
        'verifier',
        'responder',
        'department_admin',
        'admin',
        'super_admin',
      ])
    )
    .min(1, 'At least one role must be assigned'),
  reason: z.string().trim().max(400).optional().default(''),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(240).optional(),
  city: z.string().trim().max(80).optional(),
  serviceArea: z.string().trim().max(120).optional(),
  skills: z.array(z.string().trim().max(60)).max(15).optional(),
  availability: z.enum(['available', 'busy', 'offline']).optional(),
  preferredLanguage: z.enum(['en', 'hi']).optional(),
  notificationPreferences: z
    .object({
      inApp: z.boolean().optional(),
      browserPush: z.boolean().optional(),
      emailAlerts: z.boolean().optional(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const savedLocationSchema = z.object({
  label: z.string().trim().min(2).max(80),
  address: z.string().trim().max(240).optional().default(''),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const createFacilitySchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.enum([
    'Hospital',
    'Ambulance',
    'Fire station',
    'Police station',
    'Shelter',
    'Blood bank',
    'NGO',
    'Community centre',
  ]),
  address: z.string().trim().min(4).max(300),
  city: z.string().trim().max(80).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  operatingHours: z.string().trim().max(80).optional().default('Unverified'),
  notes: z.string().trim().max(400).optional().default(''),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(160),
  category: z.enum(INCIDENT_CATEGORIES),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(3000),
  address: z.string().trim().max(300).optional().default(''),
  contactDetails: z.string().trim().max(120).optional().default(''),
  latitude: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v)))
    .refine((v) => v === null || (!Number.isNaN(v) && v >= -90 && v <= 90), {
      message: 'Latitude must be between -90 and 90',
    }),
  longitude: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v)))
    .refine((v) => v === null || (!Number.isNaN(v) && v >= -180 && v <= 180), {
      message: 'Longitude must be between -180 and 180',
    }),
  coordinateSource: z.enum(['gps', 'map_picker', 'manual', 'none']).optional().default('none'),
  coordinateAccuracyMeters: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v)))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 100000), {
      message: 'GPS accuracy must be between 0 and 100000 meters',
    }),
  locationConfirmed: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
  isDemo: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
  isSos: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
  isAnonymous: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
}).refine(
  (data) => (data.latitude === null) === (data.longitude === null),
  { message: 'Provide both latitude and longitude together, or omit both.' }
);

export const updateIncidentStatusSchema = z.object({
  incidentStatus: z.enum(INCIDENT_STATUSES),
  note: z.string().trim().max(500).optional().default(''),
});

export const verifyIncidentSchema = z.object({
  verificationStatus: z.enum(['Verified', 'Rejected']),
  rejectionReason: z.string().trim().max(500).optional().default(''),
  note: z.string().trim().max(500).optional().default(''),
});

export const updateSeveritySchema = z.object({
  severity: z.enum(SEVERITY_LEVELS),
  note: z.string().trim().max(500).optional().default(''),
});

export const addAdminNoteSchema = z.object({
  note: z.string().trim().min(2, 'Note cannot be empty').max(500),
});

export const createAssignmentSchema = z.object({
  incidentId: z.string().trim().min(1),
  volunteerId: z.string().trim().min(1),
  taskType: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(600).optional().default(''),
});

export const updateAssignmentSchema = z.object({
  status: z.enum(ASSIGNMENT_STATUSES),
  volunteerNotes: z.string().trim().max(600).optional().default(''),
  declineReason: z.string().trim().max(500).optional().default(''),
  resolutionSummary: z.string().trim().max(1000).optional().default(''),
});

export const reassignAssignmentSchema = z.object({
  newVolunteerId: z.string().trim().min(1, 'Select a replacement responder.'),
  reason: z.string().trim().min(3, 'Provide a reason for reassignment.').max(500),
  notes: z.string().trim().max(600).optional().default(''),
});

export const updateAvailabilitySchema = z.object({
  availability: z.enum(['available', 'busy', 'offline']),
});

export const aiAnalyzeSchema = z.object({
  title: z.string().trim().max(160).optional().default(''),
  description: z.string().trim().min(5, 'Description is required for AI analysis').max(3000),
  category: z.enum(INCIDENT_CATEGORIES).optional(),
  address: z.string().trim().max(300).optional().default(''),
});

export const aiDuplicateSchema = z.object({
  incidentId: z.string().trim().optional(),
  title: z.string().trim().max(160).optional().default(''),
  description: z.string().trim().min(5).max(3000),
  category: z.enum(INCIDENT_CATEGORIES),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  isDemo: z.boolean().optional(),
});

export const aiAssistantSchema = z.object({
  question: z.string().trim().min(3, 'Please enter a question').max(600),
  includeDemo: z.boolean().optional().default(true),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const duplicateReviewSchema = z.object({
  candidateReportId: z.string().trim().min(2, 'Candidate report ID is required').max(64),
  decision: z.enum(['confirmed_duplicate', 'not_duplicate']),
  reason: z.string().trim().min(3, 'A decision reason is required').max(500),
});

export const approvePrioritySchema = z.object({
  priority: z.enum(['P1 - Immediate', 'P2 - Urgent', 'P3 - Standard', 'P4 - Routine']),
  note: z.string().trim().max(400).optional().default(''),
});

export const listFilterStatuses = {
  INCIDENT_CATEGORIES,
  SEVERITY_LEVELS,
  VERIFICATION_STATUSES,
  INCIDENT_STATUSES,
};
