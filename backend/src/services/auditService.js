import { AuditLog } from '../models/AuditLog.js';

export const recordAuditLog = async ({
  admin,
  action,
  incidentId = null,
  reportId = '',
  details = {},
  isDemo = false,
}) => {
  try {
    return await AuditLog.create({
      adminId: admin._id,
      adminName: admin.name || admin.email,
      action,
      incidentId,
      reportId,
      details,
      isDemo,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit log:', err.message);
    return null;
  }
};
