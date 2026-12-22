import { Incident } from '../models/Incident.js';
import { EmergencyFacility } from '../models/EmergencyFacility.js';
import { User } from '../models/User.js';

export const globalSearch = async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.json({ success: true, incidents: [], facilities: [], users: [] });
    }
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const isAdmin = ['admin', 'super_admin', 'department_admin', 'verifier'].includes(req.user.role);

    const incFilter = {
      $or: [{ reportId: rx }, { title: rx }, { description: rx }, { address: rx }, { category: rx }],
    };
    if (!isAdmin) {
      incFilter.verificationStatus = 'Verified';
    }

    const [incidents, facilities, users] = await Promise.all([
      Incident.find(incFilter)
        .sort({ createdAt: -1 })
        .limit(10)
        .select('reportId title category severity verificationStatus incidentStatus address isDemo createdAt'),
      EmergencyFacility.find({
        ...(isAdmin ? {} : { verificationStatus: 'Verified' }),
        $or: [{ name: rx }, { category: rx }, { address: rx }, { city: rx }],
      })
        .limit(8)
        .select('name category address city verificationStatus isDemo'),
      isAdmin
        ? User.find({ $or: [{ name: rx }, { email: rx }, { role: rx }] })
            .limit(8)
            .select('name email role availability isDemo')
        : Promise.resolve([]),
    ]);

    res.json({ success: true, query: q, incidents, facilities, users });
  } catch (err) {
    next(err);
  }
};
