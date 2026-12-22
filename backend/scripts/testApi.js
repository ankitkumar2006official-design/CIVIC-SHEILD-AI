/**
 * End-to-end API smoke test script for CivicShield AI.
 * Run against a running backend server:
 *   npm run test:api
 * Uses seeded demo accounts (run `npm run seed:demo` first).
 */
const BASE_URL = process.env.TEST_API_URL || 'http://localhost:5000';

const assert = (cond, msg) => {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
};

const req = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(`${BASE_URL}${path}`, {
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

const run = async () => {
  console.log(`Testing CivicShield AI API at ${BASE_URL}\n`);

  const health = await req('/api/health');
  assert(health.status === 200 && health.data.success, 'Health check failed');
  console.log('✓ Health check OK:', health.data.status, '| AI:', health.data.ai.mode);

  const publicFeed = await req('/api/incidents/public');
  assert(publicFeed.status === 200 && Array.isArray(publicFeed.data.incidents), 'Public feed failed');
  console.log(`✓ Public verified incidents: ${publicFeed.data.incidents.length}`);

  const citizenLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'citizen.demo@civicshield.local', password: 'DemoUser@123' },
  });
  assert(citizenLogin.status === 200 && citizenLogin.data.token, 'Citizen login failed');
  const citizenToken = citizenLogin.data.token;
  console.log('✓ Citizen demo login OK');

  const blockedAdmin = await req('/api/admin/dashboard', { token: citizenToken });
  assert(blockedAdmin.status === 403, 'RBAC failed: citizen accessed admin dashboard');
  console.log('✓ RBAC verified: citizen blocked from admin route (403)');

  const adminLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin.demo@civicshield.local', password: 'DemoAdmin@123' },
  });
  assert(adminLogin.status === 200 && adminLogin.data.token, 'Admin login failed');
  const adminToken = adminLogin.data.token;
  console.log('✓ Admin demo login OK');

  const aiRes = await req('/api/ai/analyze-incident', {
    method: 'POST',
    token: citizenToken,
    body: {
      title: 'Heavy waterlogging near station',
      description: 'Knee deep water blocking road after heavy rain, commuters stranded.',
      category: 'Flood',
    },
  });
  assert(aiRes.status === 200 && aiRes.data.analysis?.severity, 'AI analysis failed');
  console.log(`✓ AI analysis OK (${aiRes.data.analysis.provider}): ${aiRes.data.analysis.category} / ${aiRes.data.analysis.severity}`);

  const dashboard = await req('/api/admin/dashboard', { token: adminToken });
  assert(dashboard.status === 200 && typeof dashboard.data.stats?.totalIncidents === 'number', 'Admin dashboard failed');
  console.log('✓ Admin dashboard stats OK:', dashboard.data.stats.totalIncidents, 'total incidents');

  const assistant = await req('/api/ai/assistant', {
    method: 'POST',
    token: adminToken,
    body: { question: "Summarise today's reported incidents." },
  });
  assert(assistant.status === 200 && assistant.data.answer, 'AI assistant failed');
  console.log(`✓ AI admin assistant OK (${assistant.data.provider})`);

  const volunteerLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'volunteer.demo@civicshield.local', password: 'DemoUser@123' },
  });
  assert(volunteerLogin.status === 200 && volunteerLogin.data.token, 'Volunteer login failed');
  const vAssign = await req('/api/volunteer/assignments', { token: volunteerLogin.data.token });
  assert(vAssign.status === 200 && Array.isArray(vAssign.data.assignments), 'Volunteer assignments failed');
  console.log(`✓ Volunteer login & assignments OK (${vAssign.data.assignments.length})`);

  console.log('\nAll API smoke tests passed.');
};

run().catch((err) => {
  console.error('\n✗ Smoke test failed:', err.message);
  process.exit(1);
});
