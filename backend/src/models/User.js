import mongoose from 'mongoose';

export const USER_ROLES = [
  'citizen',
  'volunteer',
  'verifier',
  'responder',
  'department_admin',
  'admin',
  'super_admin',
];

const ROLE_PRIORITY = [
  'super_admin',
  'admin',
  'department_admin',
  'verifier',
  'responder',
  'volunteer',
  'citizen',
];

export const normalizeRoles = (rolesInput, legacyRole = 'citizen') => {
  const valid = new Set(USER_ROLES);
  const out = new Set();
  if (Array.isArray(rolesInput)) {
    for (const r of rolesInput) {
      if (valid.has(r)) out.add(r);
    }
  }
  if (valid.has(legacyRole)) {
    // Only inject legacy role if roles array was missing/empty, OR keep synced
    if (out.size === 0 || !Array.isArray(rolesInput) || rolesInput.length === 0) {
      out.add(legacyRole);
    }
  }
  if (out.size === 0) out.add('citizen');
  return [...out];
};

export const pickPrimaryRole = (roles) => {
  const list = normalizeRoles(roles);
  for (const candidate of ROLE_PRIORITY) {
    if (list.includes(candidate)) return candidate;
  }
  return list[0] || 'citizen';
};

const roleHistorySchema = new mongoose.Schema(
  {
    action: { type: String, enum: ['updated', 'granted', 'revoked'], default: 'updated' },
    previousRoles: { type: [String], default: [] },
    newRoles: { type: [String], default: [] },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    changedByName: { type: String, default: 'System' },
    reason: { type: String, default: '', maxlength: 400 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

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
      enum: USER_ROLES,
      default: 'citizen',
      index: true,
    },
    roles: {
      type: [String],
      enum: USER_ROLES,
      default: undefined,
      index: true,
    },
    roleHistory: {
      type: [roleHistorySchema],
      default: [],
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
    accountType: {
      type: String,
      enum: ['standard', 'hackathon_demo'],
      default: 'standard',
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

userSchema.pre('validate', function (next) {
  const merged = normalizeRoles(this.roles, this.role || 'citizen');
  this.roles = merged;
  this.role = pickPrimaryRole(merged);
  next();
});

userSchema.methods.getNormalizedRoles = function () {
  return normalizeRoles(this.roles, this.role || 'citizen');
};

userSchema.methods.hasRole = function (roleName) {
  return this.getNormalizedRoles().includes(roleName);
};

userSchema.methods.toSafeJSON = function (activeRole = null) {
  const roles = this.getNormalizedRoles();
  const resolvedActive = activeRole && roles.includes(activeRole) ? activeRole : this.role || roles[0];
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    roles,
    activeRole: resolvedActive,
    roleHistory: this.roleHistory || [],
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
    accountType: this.accountType || (this.isDemo ? 'hackathon_demo' : 'standard'),
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
