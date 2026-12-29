/**
 * Secure owner-only CLI script to provision OR safely upgrade an existing account
 * with authorized multi-role access (e.g., citizen + volunteer + admin).
 *
 * NEVER hardcode passwords or secrets in source code. Supply inputs via env vars:
 *
 *   # Upgrade an EXISTING account (preserves password hash & data; no ADMIN_PASSWORD required):
 *   ADMIN_EMAIL="you@example.com" ADMIN_ROLES="citizen,volunteer,admin" node scripts/createAdmin.js
 *
 *   # Provision a NEW administrator account:
 *   ADMIN_NAME="Primary Admin" ADMIN_EMAIL="admin@org.example" ADMIN_PASSWORD="<min 10 chars>" ADMIN_ROLES="citizen,volunteer,admin" node scripts/createAdmin.js
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { User, USER_ROLES, normalizeRoles, pickPrimaryRole } from '../src/models/User.js';

const parseRequestedRoles = () => {
  const raw = String(process.env.ADMIN_ROLES || '').trim();
  if (!raw) {
    const fallback = process.env.ADMIN_ROLE === 'super_admin' ? 'super_admin' : 'admin';
    return ['citizen', 'volunteer', fallback];
  }
  const parts = raw
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  const invalid = parts.filter((r) => !USER_ROLES.includes(r));
  if (invalid.length) {
    throw new Error(`Invalid role(s) in ADMIN_ROLES: ${invalid.join(', ')}`);
  }
  return normalizeRoles(parts, 'citizen');
};

const main = async () => {
  const name = String(process.env.ADMIN_NAME || '').trim();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');

  if (!email.includes('@')) {
    console.error(
      'Usage (upgrade existing): ADMIN_EMAIL="you@example.com" [ADMIN_ROLES="citizen,volunteer,admin"] node scripts/createAdmin.js\n' +
        'Usage (create new):       ADMIN_NAME="Admin" ADMIN_EMAIL="admin@org.example" ADMIN_PASSWORD="<min 10 chars>" [ADMIN_ROLES="citizen,volunteer,admin"] node scripts/createAdmin.js'
    );
    process.exit(1);
  }

  const targetRoles = parseRequestedRoles();
  await connectDB();

  const existing = await User.findOne({ email });
  if (existing) {
    const previousRoles = existing.getNormalizedRoles();
    const mergedRoles = normalizeRoles([...previousRoles, ...targetRoles], existing.role);
    existing.roles = mergedRoles;
    existing.role = pickPrimaryRole(mergedRoles);
    existing.isActive = true;
    existing.roleHistory.push({
      action: 'granted',
      previousRoles,
      newRoles: mergedRoles,
      changedByName: 'System Owner CLI',
      reason: 'Owner-authorized multi-role provisioning via scripts/createAdmin.js',
    });
    await existing.save();

    console.log(
      `[UPGRADED] ${existing.email} -> roles: ${JSON.stringify(mergedRoles)}, primary role: ${existing.role} (existing password hash preserved)`
    );
    await mongoose.disconnect();
    return;
  }

  if (name.length < 2 || password.length < 10) {
    console.error(
      `Account ${email} does not exist yet. Provide ADMIN_NAME (min 2 chars) and ADMIN_PASSWORD (min 10 chars) to create it.`
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const created = await User.create({
    name,
    email,
    passwordHash,
    role: pickPrimaryRole(targetRoles),
    roles: targetRoles,
    isActive: true,
    roleHistory: [
      {
        action: 'granted',
        previousRoles: [],
        newRoles: targetRoles,
        changedByName: 'System Owner CLI',
        reason: 'Initial owner-authorized administrator provisioning',
      },
    ],
  });

  console.log(
    `[CREATED] ${created.email} -> roles: ${JSON.stringify(created.getNormalizedRoles())}, primary role: ${created.role}`
  );
  await mongoose.disconnect();
};

main().catch(async (err) => {
  console.error('[ERROR] Provisioning failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
