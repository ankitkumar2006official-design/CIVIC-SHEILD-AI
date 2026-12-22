import { EmergencyFacility } from '../models/EmergencyFacility.js';
import { recordAuditLog } from '../services/auditService.js';

export const getFacilities = async (req, res, next) => {
  try {
    const { category, search, status, includeDemo } = req.query;
    const isAdmin = req.user && ['admin', 'super_admin', 'department_admin'].includes(req.user.role);

    const filter = {};
    if (isAdmin && status) {
      filter.verificationStatus = status;
    } else if (!isAdmin) {
      filter.verificationStatus = 'Verified';
    }
    if (category) filter.category = category;
    if (includeDemo === 'false') filter.isDemo = false;

    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { address: rx }, { city: rx }, { category: rx }];
    }

    const facilities = await EmergencyFacility.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({
      success: true,
      facilities,
      disclaimer:
        'Only administrator-verified facilities are publicly listed. Operational status and bed/vehicle availability are not live-synced unless explicitly confirmed.',
    });
  } catch (err) {
    next(err);
  }
};

export const createFacility = async (req, res, next) => {
  try {
    const { name, category, address, city, phone, operatingHours, notes, latitude, longitude } =
      req.body;
    const isAdmin = ['admin', 'super_admin', 'department_admin'].includes(req.user.role);
    const hasCoords = typeof latitude === 'number' && typeof longitude === 'number';

    const facility = await EmergencyFacility.create({
      name,
      category,
      address,
      city: city || '',
      phone: phone || '',
      operatingHours: operatingHours || 'Unverified',
      notes: notes || '',
      ...(hasCoords ? { coordinates: { type: 'Point', coordinates: [longitude, latitude] } } : {}),
      verificationStatus: isAdmin ? 'Verified' : 'Pending',
      submittedBy: req.user._id,
      ...(isAdmin ? { verifiedBy: req.user._id, verifiedAt: new Date() } : {}),
    });

    if (isAdmin) {
      await recordAuditLog({
        admin: req.user,
        action: 'FACILITY_CREATED_VERIFIED',
        details: { facilityId: facility._id, name: facility.name, category: facility.category },
      });
    }

    res.status(201).json({
      success: true,
      message: isAdmin
        ? 'Facility added and verified.'
        : 'Facility submitted for administrator verification.',
      facility,
    });
  } catch (err) {
    next(err);
  }
};

export const verifyFacility = async (req, res, next) => {
  try {
    const { verificationStatus } = req.body;
    if (!['Verified', 'Rejected'].includes(verificationStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid verification status.' });
    }
    const facility = await EmergencyFacility.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          verificationStatus,
          verifiedBy: req.user._id,
          verifiedAt: new Date(),
        },
      },
      { new: true }
    );
    if (!facility) {
      return res.status(404).json({ success: false, message: 'Facility not found.' });
    }
    await recordAuditLog({
      admin: req.user,
      action: `FACILITY_${verificationStatus.toUpperCase()}`,
      details: { facilityId: facility._id, name: facility.name },
    });
    res.json({ success: true, message: `Facility marked ${verificationStatus}.`, facility });
  } catch (err) {
    next(err);
  }
};
