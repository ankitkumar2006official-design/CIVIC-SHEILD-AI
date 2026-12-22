import { Department } from '../models/Department.js';
import { Incident } from '../models/Incident.js';
import { recordAuditLog } from '../services/auditService.js';

const DEFAULT_DEPARTMENTS = [
  {
    name: 'Fire Response Liaison',
    code: 'FIRE',
    description: 'Internal coordination team for fire and smoke reports (not an official fire department).',
    categories: ['Fire'],
  },
  {
    name: 'Medical Response Liaison',
    code: 'MED',
    description: 'Internal coordination team for medical emergency reports (call 108 / 112 for official ambulances).',
    categories: ['Medical emergency', 'Road accident'],
  },
  {
    name: 'Police & Traffic Liaison',
    code: 'POL',
    description: 'Internal coordination team for road accidents, blockages, and public-safety escalations.',
    categories: ['Road accident', 'Road blockage'],
  },
  {
    name: 'Municipal Maintenance',
    code: 'MUN',
    description: 'Coordinates fallen trees, debris clearing, and drainage complaints.',
    categories: ['Fallen tree', 'Road blockage'],
  },
  {
    name: 'Disaster Management Desk',
    code: 'DIS',
    description: 'Coordinates flooding, severe weather incidents, and SOS escalation review.',
    categories: ['Flood'],
  },
  {
    name: 'Infrastructure Assessment Team',
    code: 'INF',
    description: 'Tracks structural damage, open manholes, poles, and utility hazards.',
    categories: ['Infrastructure damage', 'Other'],
  },
];

export const ensureDefaultDepartments = async () => {
  for (const dept of DEFAULT_DEPARTMENTS) {
    const exists = await Department.findOne({ code: dept.code });
    if (!exists) {
      await Department.create(dept);
    }
  }
};

export const getDepartments = async (_req, res, next) => {
  try {
    await ensureDefaultDepartments();
    const departments = await Department.find().sort({ name: 1 }).lean();
    const counts = await Incident.aggregate([
      { $match: { departmentId: { $ne: null } } },
      { $group: { _id: '$departmentId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

    res.json({
      success: true,
      departments: departments.map((d) => ({
        ...d,
        assignedIncidentCount: countMap.get(d._id.toString()) || 0,
      })),
      note: 'Internal CivicShield coordination units only — does not imply official government agency partnership.',
    });
  } catch (err) {
    next(err);
  }
};

export const createDepartment = async (req, res, next) => {
  try {
    const { name, code, description, categories } = req.body;
    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'Name and code are required.' });
    }
    const dept = await Department.create({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      description: String(description || '').trim(),
      categories: Array.isArray(categories) ? categories : [],
    });
    await recordAuditLog({
      admin: req.user,
      action: 'DEPARTMENT_CREATED',
      details: { departmentId: dept._id, name: dept.name, code: dept.code },
    });
    res.status(201).json({ success: true, department: dept });
  } catch (err) {
    next(err);
  }
};

export const updateDepartment = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.description !== undefined) updates.description = String(req.body.description).trim();
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
    if (Array.isArray(req.body.categories)) updates.categories = req.body.categories;

    const dept = await Department.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });

    await recordAuditLog({
      admin: req.user,
      action: 'DEPARTMENT_UPDATED',
      details: { departmentId: dept._id, updates },
    });
    res.json({ success: true, department: dept });
  } catch (err) {
    next(err);
  }
};
