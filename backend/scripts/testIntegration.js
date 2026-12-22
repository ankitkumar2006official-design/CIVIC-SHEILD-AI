/**
 * CivicShield AI — Full End-to-End Integration Test Suite
 *
 * Tests:
 * 1. Health check & active Groq AI status
 * 2. Auth, JWT validation, RBAC, invalid token rejection, self-admin block
 * 3. Socket.IO auth rejection & authorised real-time rooms
 * 4. Exact 14-step emergency workflow with image upload, GPS, Groq AI,
 *    duplicate detection, admin verification, volunteer accept/progress,
 *    admin resolution, and real-time notifications.
 * 5. Cleans up synthetic test records afterward.
 *
 * Usage:
 *   npm run test:integration
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { initSocket } from '../src/socket/index.js';
import { seedDemoData } from '../src/services/demoSeedService.js';
import { Incident } from '../src/models/Incident.js';
import { Assignment } from '../src/models/Assignment.js';
import { Notification } from '../src/models/Notification.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { UPLOADS_DIR } from '../src/middleware/upload.js';
import { io as ioClient } from '../../frontend/node_modules/socket.io-client/build/esm/index.js';

const assert = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
};

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const run = async () => {
  await connectDB();
  await seedDemoData({ reset: false });

  const server = http.createServer(app);
  const io = initSocket(server);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const BASE = `http://127.0.0.1:${port}`;

  const createdIncidentIds = [];
  const createdImageFiles = [];
  const sockets = [];

  const apiReq = async (p, { method = 'GET', token, body } = {}) => {
    const res = await fetch(`${BASE}${p}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  try {
    console.log('\n[1] Health & AI Status');
    const health = await apiReq('/api/health');
    assert(health.status === 200 && health.data.databaseConnected, 'DB health check failed');
    console.log(`  PASS: DB connected | AI mode=${health.data.ai.mode} | model=${health.data.ai.model}`);

    console.log('\n[2] Auth, RBAC & Security Guards');
    const selfAdmin = await apiReq('/api/auth/register', {
      method: 'POST',
      body: { name: 'Attacker', email: 'no@example.com', password: 'Password123', role: 'admin' },
    });
    assert(selfAdmin.status === 400, `Expected 400 blocking self-admin, got ${selfAdmin.status}`);
    console.log('  PASS: Self-registration as admin rejected (400)');

    const badToken = await apiReq('/api/auth/me', { token: 'invalid.jwt.token' });
    assert(badToken.status === 401, `Expected 401 for invalid JWT, got ${badToken.status}`);
    console.log('  PASS: Invalid JWT rejected (401)');

    const unauth = await apiReq('/api/admin/dashboard');
    assert(unauth.status === 401, `Expected 401 unauthenticated admin route, got ${unauth.status}`);
    console.log('  PASS: Unauthorized admin request rejected (401)');

    const citizenLogin = await apiReq('/api/auth/login', {
      method: 'POST',
      body: { email: 'citizen.demo@civicshield.local', password: 'DemoUser@123' },
    });
    const volunteerLogin = await apiReq('/api/auth/login', {
      method: 'POST',
      body: { email: 'volunteer2.demo@civicshield.local', password: 'DemoUser@123' },
    });
    const adminLogin = await apiReq('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin.demo@civicshield.local', password: 'DemoAdmin@123' },
    });
    assert(citizenLogin.status === 200 && citizenLogin.data.token, 'Citizen login failed');
    assert(volunteerLogin.status === 200 && volunteerLogin.data.token, 'Volunteer login failed');
    assert(adminLogin.status === 200 && adminLogin.data.token, 'Admin login failed');
    const cToken = citizenLogin.data.token;
    const vToken = volunteerLogin.data.token;
    const aToken = adminLogin.data.token;
    const volunteerId = volunteerLogin.data.user.id;
    console.log('  PASS: Citizen, Volunteer & Admin logins OK');

    const rbacCheck = await apiReq('/api/admin/dashboard', { token: cToken });
    assert(rbacCheck.status === 403, `Expected 403 citizen on admin route, got ${rbacCheck.status}`);
    console.log('  PASS: RBAC blocks citizen from admin dashboard (403)');

    console.log('\n[3] Socket.IO Authentication & Realtime Channels');
    const badSocketOk = await new Promise((resolve) => {
      const s = ioClient(BASE, { auth: { token: 'bad-token' }, reconnection: false, timeout: 4000 });
      sockets.push(s);
      s.on('connect', () => resolve(false));
      s.on('connect_error', () => resolve(true));
    });
    assert(badSocketOk, 'Unauthenticated Socket.IO connection should be rejected');
    console.log('  PASS: Invalid Socket.IO token rejected');

    const adminEvents = [];
    const volEvents = [];
    const citizenEvents = [];

    const connectSocket = (token, bucket) =>
      new Promise((resolve, reject) => {
        const s = ioClient(BASE, { auth: { token }, transports: ['websocket'], timeout: 5000 });
        sockets.push(s);
        s.on('notification:new', (p) => bucket.push({ event: 'notification:new', ...p }));
        s.on('incident:new', (p) => bucket.push({ event: 'incident:new', ...p }));
        s.on('incident:updated', (p) => bucket.push({ event: 'incident:updated', ...p }));
        s.on('assignment:updated', (p) => bucket.push({ event: 'assignment:updated', ...p }));
        s.on('connect', () => resolve(s));
        s.on('connect_error', reject);
      });

    await Promise.all([
      connectSocket(aToken, adminEvents),
      connectSocket(vToken, volEvents),
      connectSocket(cToken, citizenEvents),
    ]);
    console.log('  PASS: Admin, Volunteer & Citizen Socket.IO connected');

    console.log('\n[4] Full 14-Step End-to-End Workflow');
    // Steps 2-7: Citizen submits flood report with PNG image & GPS near seeded flood CS-DEMO-1001
    const fd = new FormData();
    fd.append('title', '[E2E-TEST] Heavy waterlogging near Sector 12 underpass');
    fd.append('category', 'Flood');
    fd.append(
      'description',
      'Knee-deep rainwater submerging Sector 12 underpass lanes after heavy rain, vehicles stalled.'
    );
    fd.append('address', 'Sector 12 Underpass, Central Zone (E2E Test)');
    fd.append('latitude', '28.6141');
    fd.append('longitude', '77.2093');
    fd.append('coordinateSource', 'gps');
    fd.append('isDemo', 'true');
    fd.append('images', new Blob([TINY_PNG], { type: 'image/png' }), 'flood-test.png');

    const submitRes = await fetch(`${BASE}/api/incidents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cToken}` },
      body: fd,
    });
    const submitData = await submitRes.json();
    assert(submitRes.status === 201 && submitData.incident?._id, `Submit failed: ${JSON.stringify(submitData)}`);
    const inc = submitData.incident;
    createdIncidentIds.push(inc._id);
    for (const u of inc.imageUrls || []) {
      createdImageFiles.push(path.join(UPLOADS_DIR, path.basename(u)));
    }
    assert(inc.imageUrls.length === 1, 'Image upload missing');
    assert(inc.coordinates?.coordinates?.length === 2, 'GPS coordinates missing');
    assert(inc.aiAnalysis?.category && inc.aiAnalysis?.severity, 'AI analysis missing');
    assert(inc.relatedReports?.length >= 1, 'Expected duplicate detection to flag nearby CS-DEMO-1001');
    console.log(
      `  PASS (Steps 2-7): Created ${inc.reportId} | Image=${inc.imageUrls.length} | AI=${inc.aiAnalysis.provider}/${inc.aiAnalysis.severity} | Duplicates=${inc.relatedReports.length}`
    );

    // Step 8: Appears on admin dashboard
    await new Promise((r) => setTimeout(r, 300));
    const dash = await apiReq('/api/admin/incidents?includeDemo=true&limit=20', { token: aToken });
    assert(dash.data.incidents.some((i) => i._id === inc._id), 'Incident missing on admin dashboard');
    assert(adminEvents.some((e) => e.event === 'incident:new'), 'Admin socket did not receive incident:new');
    console.log('  PASS (Step 8): Visible in admin dashboard & Socket.IO notified admin');

    // Step 9: Admin verifies report
    const verifyRes = await apiReq(`/api/admin/incidents/${inc._id}/verify`, {
      method: 'PATCH',
      token: aToken,
      body: { verificationStatus: 'Verified', note: 'E2E verified.' },
    });
    assert(verifyRes.status === 200 && verifyRes.data.incident.verificationStatus === 'Verified', 'Verify failed');
    console.log('  PASS (Step 9): Admin verified report');

    // Step 10: Admin assigns volunteer
    const assignRes = await apiReq('/api/admin/assignments', {
      method: 'POST',
      token: aToken,
      body: {
        incidentId: inc._id,
        volunteerId,
        taskType: 'Safe Perimeter Warning',
        notes: 'Stay on dry pavement only.',
      },
    });
    assert(assignRes.status === 201 && assignRes.data.assignment?._id, `Assign failed: ${assignRes.data.message}`);
    const assignmentId = assignRes.data.assignment._id;
    await new Promise((r) => setTimeout(r, 300));
    assert(volEvents.some((e) => e.event === 'notification:new' && e.notification?.relatedReportId === inc.reportId), 'Volunteer did not receive assignment notification');
    console.log('  PASS (Step 10): Admin assigned volunteer & Socket.IO notified volunteer');

    // Step 11: Volunteer accepts assignment
    const acceptRes = await apiReq(`/api/volunteer/assignments/${assignmentId}`, {
      method: 'PATCH',
      token: vToken,
      body: { status: 'accepted', volunteerNotes: 'On my way.' },
    });
    assert(acceptRes.status === 200 && acceptRes.data.assignment.status === 'accepted', 'Volunteer accept failed');
    console.log('  PASS (Step 11): Volunteer accepted assignment');

    // Step 12: Volunteer updates progress
    const progRes = await apiReq(`/api/volunteer/assignments/${assignmentId}`, {
      method: 'PATCH',
      token: vToken,
      body: { status: 'in_progress', volunteerNotes: 'Directing commuters from safe curb.' },
    });
    assert(progRes.status === 200 && progRes.data.assignment.status === 'in_progress', 'Progress update failed');
    console.log('  PASS (Step 12): Volunteer updated progress to in_progress');

    // Step 13: Admin resolves incident
    const resolveRes = await apiReq(`/api/incidents/${inc._id}/status`, {
      method: 'PATCH',
      token: aToken,
      body: { incidentStatus: 'Resolved', note: 'Water receded; lane reopened.' },
    });
    assert(resolveRes.status === 200 && resolveRes.data.incident.incidentStatus === 'Resolved', 'Resolve failed');
    console.log('  PASS (Step 13): Admin resolved incident');

    // Step 14: Citizen receives real-time & persisted notification
    await new Promise((r) => setTimeout(r, 300));
    assert(
      citizenEvents.some((e) => e.event === 'notification:new' && e.notification?.type === 'incident_resolved'),
      'Citizen socket did not receive incident_resolved notification'
    );
    const notifRes = await apiReq('/api/notifications', { token: cToken });
    assert(
      notifRes.data.notifications.some((n) => n.relatedReportId === inc.reportId && n.type === 'incident_resolved'),
      'Citizen persisted notification missing'
    );
    console.log('  PASS (Step 14): Citizen received real-time & persisted resolution notification');

    console.log('\nALL INTEGRATION TESTS PASSED!');
  } finally {
    // Clean up synthetic test artifacts (preserves seeded demo data)
    for (const id of createdIncidentIds) {
      await Promise.all([
        Incident.deleteOne({ _id: id }),
        Assignment.deleteMany({ incidentId: id }),
        Notification.deleteMany({ relatedIncidentId: id }),
        AuditLog.deleteMany({ incidentId: id }),
      ]).catch(() => {});
    }
    for (const f of createdImageFiles) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    sockets.forEach((s) => s.disconnect());
    io.close();
    server.close();
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('\nINTEGRATION TEST FAILED:', err.message);
  process.exit(1);
});
