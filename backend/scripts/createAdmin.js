/**
 * Secure owner-only CLI script to provision an initial administrator account.
 * NEVER hardcode passwords in source code. Supply credentials via environment variables:
 *
 *   ADMIN_NAME="Primary Admin" ADMIN_EMAIL="admin@org.example" ADMIN_PASSWORD="<strong-password>" node scripts/createAdmin.js
 *
 * Preserves existing accounts (exits cleanly without overwriting if email already exists).
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';

const main = async () => {
  const name = String(process.env.ADMIN_NAME || '').trim();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const role = process.env.ADMIN_ROLE === 'super_admin' ? 'super_admin' : 'admin';

  if (name.length < 2 || !email.includes('@') || password.length < 10) {
    console.error(
      'Usage: ADMIN_NAME="..." ADMIN_EMAIL="admin@org.example" ADMIN_PASSWORD="<min 10 chars>" [ADMIN_ROLE=admin|super_admin] node scripts/createAdmin.js'
    );
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`[SKIP] Account already exists for ${email} (role: ${existing.role}). Existing password hash preserved.`);
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const created = await User.create({
    name,
    email,
    passwordHash,
    role,
    isActive: true,
  });

  console.log(`[CREATED] Administrator provisioned: ${created.email} (role: ${created.role})`);
  await mongoose.disconnect();
};

main().catch(async (err) => {
  console.error('[ERROR] Provisioning failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
