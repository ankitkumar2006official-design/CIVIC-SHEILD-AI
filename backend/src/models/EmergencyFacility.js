import mongoose from 'mongoose';

export const FACILITY_CATEGORIES = [
  'Hospital',
  'Ambulance',
  'Fire station',
  'Police station',
  'Shelter',
  'Blood bank',
  'NGO',
  'Community centre',
];

const emergencyFacilitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, enum: FACILITY_CATEGORIES, required: true, index: true },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    operatingHours: { type: String, trim: true, default: 'Unverified' },
    notes: { type: String, trim: true, default: '' },
    coordinates: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number], // [lng, lat]
        validate: {
          validator: (v) =>
            !v ||
            v.length === 0 ||
            (v.length === 2 && v[0] >= -180 && v[0] <= 180 && v[1] >= -90 && v[1] <= 90),
          message: 'Invalid [longitude, latitude] coordinates.',
        },
      },
    },
    verificationStatus: {
      type: String,
      enum: ['Pending', 'Verified', 'Rejected'],
      default: 'Pending',
      index: true,
    },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

emergencyFacilitySchema.index({ coordinates: '2dsphere' }, { sparse: true });

export const EmergencyFacility = mongoose.model('EmergencyFacility', emergencyFacilitySchema);
