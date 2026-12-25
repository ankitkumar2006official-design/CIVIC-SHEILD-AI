import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: [
        'citizen',
        'volunteer',
        'verifier',
        'responder',
        'department_admin',
        'admin',
        'super_admin',
      ],
      default: 'citizen',
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    profileImage: {
      type: String,
      default: '',
    },
    location: {
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      serviceArea: { type: String, default: '' },
      coordinates: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          type: [Number], // [lng, lat]
          default: undefined,
        },
      },
    },
    skills: {
      type: [String],
      default: [],
    },
    availability: {
      type: String,
      enum: ['available', 'busy', 'offline'],
      default: 'available',
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi'],
      default: 'en',
    },
    savedLocations: {
      type: [
        {
          label: { type: String, required: true, trim: true, maxlength: 80 },
          address: { type: String, default: '', trim: true, maxlength: 240 },
          latitude: { type: Number, min: -90, max: 90, required: true },
          longitude: { type: Number, min: -180, max: 180, required: true },
        },
      ],
      default: [],
    },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      browserPush: { type: Boolean, default: false },
      emailAlerts: { type: Boolean, default: false },
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    phone: this.phone,
    profileImage: this.profileImage,
    location: this.location,
    skills: this.skills,
    availability: this.availability,
    preferredLanguage: this.preferredLanguage || 'en',
    savedLocations: this.savedLocations || [],
    notificationPreferences: this.notificationPreferences || {
      inApp: true,
      browserPush: false,
      emailAlerts: false,
    },
    isDemo: this.isDemo,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
