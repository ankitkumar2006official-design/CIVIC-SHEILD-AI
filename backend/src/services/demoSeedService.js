import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User, normalizeRoles, pickPrimaryRole } from '../models/User.js';
import { Incident } from '../models/Incident.js';
import { Assignment } from '../models/Assignment.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';
import { EmergencyFacility } from '../models/EmergencyFacility.js';

export const DEMO_ACCOUNTS = [
  {
    name: 'Aarav Mehta (Demo Citizen)',
    email: 'citizen.demo@civicshield.local',
    password: 'DemoUser@123',
    role: 'citizen',
    phone: '+91 98000 10001',
    city: 'New Delhi (Simulated)',
  },
  {
    name: 'Priya Sharma (Demo Volunteer)',
    email: 'volunteer.demo@civicshield.local',
    password: 'DemoUser@123',
    role: 'volunteer',
    phone: '+91 98000 20002',
    city: 'New Delhi (Simulated)',
    serviceArea: 'Sector 12 - Central District (Simulated)',
    skills: ['First Aid Awareness', 'Crowd Guidance', 'Relief Distribution', 'Hindi & English'],
    availability: 'available',
  },
  {
    name: 'Rohan Verma (Demo Volunteer)',
    email: 'volunteer2.demo@civicshield.local',
    password: 'DemoUser@123',
    role: 'volunteer',
    phone: '+91 98000 20003',
    city: 'New Delhi (Simulated)',
    serviceArea: 'East Corridor (Simulated)',
    skills: ['Logistics Coordination', 'Traffic Guidance', 'Community Communication'],
    availability: 'available',
  },
  {
    name: 'Ananya Rao (Demo Admin)',
    email: 'admin.demo@civicshield.local',
    password: 'DemoAdmin@123',
    role: 'admin',
    phone: '+91 98000 30001',
    city: 'Central Command (Simulated)',
  },
];

/**
 * Idempotently provisions or updates the dedicated Hackathon Administrator Demo Account
 * strictly from backend environment variables (DEMO_ADMIN_ENABLED, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD).
 * - NEVER hardcodes passwords.
 * - NEVER grants super_admin.
 * - NEVER modifies real (non-demo) user accounts.
 * - Preserves any unrelated roles already assigned to the demo account.
 */
export const ensureHackathonDemoAdmin = async () => {
  if (!env.DEMO_ADMIN_ENABLED) {
    return { skipped: true, reason: 'DEMO_ADMIN_ENABLED is not true', email: env.DEMO_ADMIN_EMAIL };
  }
  const email = env.DEMO_ADMIN_EMAIL;
  const password = env.DEMO_ADMIN_PASSWORD;
  if (!email || !password || password.length < 10) {
    return {
      skipped: true,
      reason: 'DEMO_ADMIN_PASSWORD must be configured (min 10 chars) in backend environment variables.',
      email,
    };
  }

  const existing = await User.findOne({ email }).select('+passwordHash');
  if (existing) {
    if (!existing.isDemo && existing.accountType !== 'hackathon_demo') {
      return {
        skipped: true,
        reason: `Refused to modify real non-demo account ${email}.`,
        email,
      };
    }
    const prevRoles = existing.getNormalizedRoles();
    // Ensure 'admin' is present without overwriting unrelated roles; NEVER grant super_admin
    const nextRoles = normalizeRoles([...prevRoles, 'admin'], existing.role).filter(
      (r) => r !== 'super_admin'
    );
    existing.roles = nextRoles;
    existing.role = pickPrimaryRole(nextRoles);
    existing.accountType = 'hackathon_demo';
    existing.isDemo = true;
    existing.isActive = true;
    const matchesPassword = await bcrypt.compare(password, existing.passwordHash || '').catch(() => false);
    if (!matchesPassword) {
      existing.passwordHash = await bcrypt.hash(password, 12);
    }
    await existing.save();
    return { updated: true, skipped: false, email: existing.email, roles: nextRoles, passwordSynced: !matchesPassword };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const created = await User.create({
    name: 'Hackathon Demo Administrator',
    email,
    passwordHash,
    role: 'admin',
    roles: ['admin'],
    accountType: 'hackathon_demo',
    isDemo: true,
    isActive: true,
    location: { city: 'Simulated Command Center' },
    roleHistory: [
      {
        action: 'granted',
        previousRoles: [],
        newRoles: ['admin'],
        changedByName: 'Demo Seeder',
        reason: 'Hackathon demonstration administrator provisioned via DEMO_ADMIN_* env vars',
      },
    ],
  });

  return { created: true, skipped: false, email: created.email, roles: created.getNormalizedRoles() };
};

export const seedDemoData = async ({ reset = false } = {}) => {
  if (reset) {
    await Promise.all([
      Incident.deleteMany({ isDemo: true }),
      Assignment.deleteMany({ isDemo: true }),
      Notification.deleteMany({ isDemo: true }),
      AuditLog.deleteMany({ isDemo: true }),
    ]);
  }

  // Ensure demo accounts exist (idempotent by email; never overwrites real accounts)
  const userMap = {};
  for (const acc of DEMO_ACCOUNTS) {
    let user = await User.findOne({ email: acc.email });
    if (!user) {
      const passwordHash = await bcrypt.hash(acc.password, 10);
      user = await User.create({
        name: acc.name,
        email: acc.email,
        passwordHash,
        role: acc.role,
        phone: acc.phone,
        location: {
          city: acc.city,
          serviceArea: acc.serviceArea || '',
          address: acc.city,
        },
        skills: acc.skills || [],
        availability: acc.availability || 'available',
        isDemo: true,
        isActive: true,
      });
    }
    userMap[acc.email] = user;
  }

  const citizen = userMap['citizen.demo@civicshield.local'];
  const volunteer1 = userMap['volunteer.demo@civicshield.local'];
  const volunteer2 = userMap['volunteer2.demo@civicshield.local'];
  const admin = userMap['admin.demo@civicshield.local'];

  // Provision dedicated hackathon_demo administrator account if DEMO_ADMIN_ENABLED=true
  const demoAdminResult = await ensureHackathonDemoAdmin();

  // Helper for idempotent incident insertion by reportId
  const ensureIncident = async (docData) => {
    const existing = await Incident.findOne({ reportId: docData.reportId });
    if (existing) return { doc: existing, created: false };
    const created = await Incident.create(docData);
    return { doc: created, created: true };
  };

  let createdIncidents = 0;

  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000);

  // Fictional demo coordinates clustered around central New Delhi purely for simulation
  const { doc: floodMain, created: floodMainCreated } = await ensureIncident({
    reportId: 'CS-DEMO-1001',
    title: '[SIMULATED] Severe waterlogging near Sector 12 Underpass',
    description:
      'Knee-deep rainwater has submerged both lanes of the fictional Sector 12 underpass after heavy downpour. Several two-wheelers are stalled and pedestrians are struggling to cross safely.',
    language: 'en',
    category: 'Flood',
    coordinates: { type: 'Point', coordinates: [77.209, 28.6139] },
    coordinateSource: 'gps',
    address: 'Sector 12 Underpass, Central Zone (Simulated Location)',
    contactDetails: '+91 98000 10001',
    severity: 'High',
    severitySource: 'admin_verified',
    aiAnalysis: {
      category: 'Flood',
      severity: 'High',
      confidence: 0.92,
      summary: 'Waterlogging reported obstructing both lanes at a fictional residential underpass with stalled vehicles.',
      translatedSummary: '',
      detectedLanguage: 'en',
      assistanceRequired: ['Evacuation assessment', 'Drainage clearance alert', 'Traffic detour advisory'],
      keywords: ['waterlogging', 'underpass', 'stalled', 'rainwater'],
      requiresHumanVerification: true,
      provider: 'fallback_rules',
      model: 'demo-simulated-analysis',
      analyzedAt: hoursAgo(5),
    },
    aiConfidence: 0.92,
    aiSummary: 'Waterlogging reported obstructing both lanes at a fictional residential underpass with stalled vehicles.',
    verificationStatus: 'Verified',
    verifiedBy: admin._id,
    verifiedAt: hoursAgo(4.5),
    incidentStatus: 'In Progress',
    reportedBy: citizen._id,
    assignedVolunteers: [volunteer1._id],
    adminNotes: [
      {
        note: '[SIMULATED] Verified via citizen photo review. Volunteer assigned strictly for safe perimeter guidance and commuter warning.',
        author: admin._id,
        authorName: admin.name,
        createdAt: hoursAgo(4.4),
      },
    ],
    isDemo: true,
    demoScenarioTag: 'primary_flood_scenario',
    createdAt: hoursAgo(5),
    updatedAt: hoursAgo(1.2),
  });
  if (floodMainCreated) createdIncidents++;

  // Duplicate report in Hindi to showcase multilingual + duplicate detection
  const { doc: floodDuplicate, created: floodDupCreated } = await ensureIncident({
    reportId: 'CS-DEMO-1002',
    title: '[SIMULATED] सेक्टर 12 अंडरपास में भारी जलभराव',
    description:
      'तेज बारिश के बाद सेक्टर 12 अंडरपास के पास घुटनों तक पानी भर गया है। गाड़ियां बंद हो रही हैं और रास्ता पूरी तरह बाधित है।',
    language: 'hi',
    category: 'Flood',
    coordinates: { type: 'Point', coordinates: [77.2104, 28.6147] },
    coordinateSource: 'gps',
    address: 'सेक्टर 12 अंडरपास, मेन रोड (Simulated Location)',
    severity: 'High',
    severitySource: 'ai_preliminary',
    aiAnalysis: {
      category: 'Flood',
      severity: 'High',
      confidence: 0.89,
      summary: 'Heavy waterlogging reported at Sector 12 underpass causing stalled vehicles and blocked passage.',
      translatedSummary:
        'Hindi report translated summary: Knee-deep water accumulation near Sector 12 underpass following heavy rain; vehicles stalling and road blocked.',
      detectedLanguage: 'hi',
      assistanceRequired: ['Water level assessment', 'Traffic diversion advisory'],
      keywords: ['जलभराव', 'बारिश', 'अंडरपास', 'flood'],
      requiresHumanVerification: true,
      provider: 'fallback_rules',
      model: 'demo-simulated-analysis',
      analyzedAt: hoursAgo(4.2),
    },
    aiConfidence: 0.89,
    aiSummary: 'Heavy waterlogging reported at Sector 12 underpass causing stalled vehicles and blocked passage.',
    verificationStatus: 'Pending',
    incidentStatus: 'Under Review',
    reportedBy: citizen._id,
    relatedReports: [
      {
        incidentId: floodMain._id,
        reportId: floodMain.reportId,
        similarityScore: 0.88,
        distanceMeters: 162,
        reason: 'Same Flood category, ~162m apart, submitted within 1 hour describing same underpass waterlogging.',
        detectionSource: 'heuristic',
      },
    ],
    isDemo: true,
    demoScenarioTag: 'duplicate_hindi_report',
    createdAt: hoursAgo(4.2),
    updatedAt: hoursAgo(4),
  });
  if (floodDupCreated) createdIncidents++;

  // Back-link on main flood report (idempotent)
  if (!floodMain.relatedReports.some((r) => r.reportId === floodDuplicate.reportId)) {
    floodMain.relatedReports.push({
      incidentId: floodDuplicate._id,
      reportId: floodDuplicate.reportId,
      similarityScore: 0.88,
      distanceMeters: 162,
      reason: 'Linked bilingual (Hindi) report describing waterlogging at the same simulated location.',
      detectionSource: 'heuristic',
    });
    await floodMain.save();
  }

  const { doc: fireIncident, created: fireCreated } = await ensureIncident({
    reportId: 'CS-DEMO-1003',
    title: '[SIMULATED] Electrical smoke near Market Block C',
    description:
      'Thick smoke spotted coming from a ground-floor storage room behind Market Block C. Local shopkeepers moved back safely. Official emergency services should be contacted immediately.',
    language: 'en',
    category: 'Fire',
    coordinates: { type: 'Point', coordinates: [77.2245, 28.6289] },
    coordinateSource: 'map_picker',
    address: 'Market Block C Rear Lane (Simulated Location)',
    severity: 'Critical',
    severitySource: 'ai_preliminary',
    aiAnalysis: {
      category: 'Fire',
      severity: 'Critical',
      confidence: 0.94,
      summary: 'Smoke reported from a storage room behind Market Block C; evacuation perimeter noted.',
      translatedSummary: '',
      detectedLanguage: 'en',
      assistanceRequired: [
        'Immediate official fire-service advisory (not auto-dispatched)',
        'Keep bystanders at safe distance',
      ],
      keywords: ['smoke', 'electrical', 'storage', 'market'],
      requiresHumanVerification: true,
      provider: 'fallback_rules',
      model: 'demo-simulated-analysis',
      analyzedAt: hoursAgo(2.1),
    },
    aiConfidence: 0.94,
    aiSummary: 'Smoke reported from a storage room behind Market Block C; evacuation perimeter noted.',
    verificationStatus: 'Pending',
    incidentStatus: 'Submitted',
    reportedBy: citizen._id,
    isDemo: true,
    createdAt: hoursAgo(2.1),
    updatedAt: hoursAgo(2.1),
  });
  if (fireCreated) createdIncidents++;

  const { doc: fallenTree, created: treeCreated } = await ensureIncident({
    reportId: 'CS-DEMO-1004',
    title: '[SIMULATED] Fallen neem tree blocking Park Avenue lane',
    description:
      'A large tree uprooted during wind gusts and is blocking the eastbound lane near Park Avenue Gate 2. No injuries observed so far.',
    language: 'en',
    category: 'Fallen tree',
    coordinates: { type: 'Point', coordinates: [77.1965, 28.6052] },
    coordinateSource: 'gps',
    address: 'Park Avenue Gate 2 (Simulated Location)',
    severity: 'Medium',
    severitySource: 'admin_verified',
    aiAnalysis: {
      category: 'Fallen tree',
      severity: 'Medium',
      confidence: 0.91,
      summary: 'Uprooted tree obstructing eastbound traffic lane near Park Avenue Gate 2 with no reported injuries.',
      translatedSummary: '',
      detectedLanguage: 'en',
      assistanceRequired: ['Traffic detour warning', 'Municipal clearance coordination'],
      keywords: ['tree', 'uprooted', 'blocking', 'eastbound'],
      requiresHumanVerification: true,
      provider: 'fallback_rules',
      model: 'demo-simulated-analysis',
      analyzedAt: hoursAgo(9),
    },
    aiConfidence: 0.91,
    aiSummary: 'Uprooted tree obstructing eastbound traffic lane near Park Avenue Gate 2 with no reported injuries.',
    verificationStatus: 'Verified',
    verifiedBy: admin._id,
    verifiedAt: hoursAgo(8.5),
    incidentStatus: 'Assigned',
    reportedBy: citizen._id,
    assignedVolunteers: [volunteer2._id],
    isDemo: true,
    createdAt: hoursAgo(9),
    updatedAt: hoursAgo(6),
  });
  if (treeCreated) createdIncidents++;

  const { doc: infraDamage, created: infraCreated } = await ensureIncident({
    reportId: 'CS-DEMO-1005',
    title: '[SIMULATED] Open manhole cover along School Road',
    description:
      'Broken concrete slab next to a pedestrian walkway creating a tripping hazard near the fictional Civic School bus stop.',
    language: 'en',
    category: 'Infrastructure damage',
    coordinates: { type: 'Point', coordinates: [77.216, 28.598] },
    coordinateSource: 'map_picker',
    address: 'School Road Bus Stop (Simulated Location)',
    severity: 'Low',
    severitySource: 'admin_verified',
    aiAnalysis: {
      category: 'Infrastructure damage',
      severity: 'Low',
      confidence: 0.82,
      summary: 'Damaged concrete cover near pedestrian walkway creating a localized safety hazard.',
      translatedSummary: '',
      detectedLanguage: 'en',
      assistanceRequired: ['Hazard signage placement', 'Civic maintenance ticket'],
      keywords: ['manhole', 'concrete', 'walkway', 'hazard'],
      requiresHumanVerification: true,
      provider: 'fallback_rules',
      model: 'demo-simulated-analysis',
      analyzedAt: hoursAgo(28),
    },
    aiConfidence: 0.82,
    aiSummary: 'Damaged concrete cover near pedestrian walkway creating a localized safety hazard.',
    verificationStatus: 'Verified',
    verifiedBy: admin._id,
    verifiedAt: hoursAgo(26),
    incidentStatus: 'Resolved',
    reportedBy: citizen._id,
    adminNotes: [
      {
        note: '[SIMULATED] Temporary barricades placed and maintenance closure confirmed.',
        author: admin._id,
        authorName: admin.name,
        createdAt: hoursAgo(12),
      },
    ],
    isDemo: true,
    createdAt: hoursAgo(28),
    updatedAt: hoursAgo(12),
  });
  if (infraCreated) createdIncidents++;

  const { created: blockageCreated } = await ensureIncident({
    reportId: 'CS-DEMO-1006',
    title: '[SIMULATED] Road blockage from construction debris',
    description:
      'Unmarked debris pile covering half the service lane near Ring Junction East, slowing emergency vehicle access.',
    language: 'en',
    category: 'Road blockage',
    coordinates: { type: 'Point', coordinates: [77.2355, 28.6175] },
    coordinateSource: 'gps',
    address: 'Ring Junction East Service Lane (Simulated Location)',
    severity: 'Medium',
    severitySource: 'ai_preliminary',
    aiAnalysis: {
      category: 'Road blockage',
      severity: 'Medium',
      confidence: 0.86,
      summary: 'Unmarked debris partially obstructing Ring Junction East service lane.',
      translatedSummary: '',
      detectedLanguage: 'en',
      assistanceRequired: ['Traffic warning guidance', 'Debris removal notification'],
      keywords: ['debris', 'blockage', 'service lane', 'junction'],
      requiresHumanVerification: true,
      provider: 'fallback_rules',
      model: 'demo-simulated-analysis',
      analyzedAt: hoursAgo(14),
    },
    aiConfidence: 0.86,
    aiSummary: 'Unmarked debris partially obstructing Ring Junction East service lane.',
    verificationStatus: 'Pending',
    incidentStatus: 'Submitted',
    reportedBy: citizen._id,
    isDemo: true,
    createdAt: hoursAgo(14),
    updatedAt: hoursAgo(14),
  });
  if (blockageCreated) createdIncidents++;

  // Volunteer Assignments (idempotent)
  const ensureAssignment = async (data) => {
    const exists = await Assignment.findOne({
      incidentId: data.incidentId,
      volunteerId: data.volunteerId,
      isDemo: true,
    });
    if (!exists) {
      await Assignment.create(data);
      return true;
    }
    return false;
  };

  let createdAssignments = 0;
  if (
    await ensureAssignment({
      incidentId: floodMain._id,
      volunteerId: volunteer1._id,
      assignedBy: admin._id,
      taskType: 'Safe Perimeter Warning & Commuter Guidance',
      status: 'in_progress',
      notes: '[SIMULATED] Do not enter standing water. Guide commuters away from the flooded underpass and share status photo updates from safe ground.',
      volunteerNotes: 'Reached north entrance on safe pavement. Warning commuters to detour via flyover.',
      assignedAt: hoursAgo(4.3),
      respondedAt: hoursAgo(4.1),
      isDemo: true,
    })
  ) {
    createdAssignments++;
  }
  if (
    await ensureAssignment({
      incidentId: fallenTree._id,
      volunteerId: volunteer2._id,
      assignedBy: admin._id,
      taskType: 'Traffic Signage & Observation',
      status: 'pending',
      notes: '[SIMULATED] Place high-visibility cones at safe distance and observe if overhead wires are impacted. Do not attempt cutting.',
      assignedAt: hoursAgo(6),
      isDemo: true,
    })
  ) {
    createdAssignments++;
  }

  // Persisted notifications (idempotent by recipient + relatedReportId + title)
  const existingNotifCount = await Notification.countDocuments({ isDemo: true });
  if (existingNotifCount === 0) {
    await Notification.create([
      {
        recipientId: citizen._id,
        title: 'Report Verified (Simulated)',
        message: 'Your simulated report CS-DEMO-1001 has been verified by the command centre.',
        type: 'incident_verified',
        relatedIncidentId: floodMain._id,
        relatedReportId: floodMain.reportId,
        read: false,
        isDemo: true,
      },
      {
        recipientId: volunteer1._id,
        title: 'Active Assignment (Simulated)',
        message: 'You are assigned to CS-DEMO-1001 (Safe Perimeter Warning & Commuter Guidance). Follow safety protocol.',
        type: 'incident_assigned',
        relatedIncidentId: floodMain._id,
        relatedReportId: floodMain.reportId,
        read: true,
        isDemo: true,
      },
      {
        recipientId: volunteer2._id,
        title: 'New Assignment Request (Simulated)',
        message: 'Please review assignment request for CS-DEMO-1004 (Fallen tree at Park Avenue Gate 2).',
        type: 'incident_assigned',
        relatedIncidentId: fallenTree._id,
        relatedReportId: fallenTree.reportId,
        read: false,
        isDemo: true,
      },
      {
        recipientId: admin._id,
        title: 'Critical Unverified Report (Simulated)',
        message: 'New simulated report CS-DEMO-1003 (Fire - electrical smoke) requires immediate human verification.',
        type: 'incident_submitted',
        relatedIncidentId: fireIncident._id,
        relatedReportId: fireIncident.reportId,
        read: false,
        isDemo: true,
      },
    ]);
  }

  // Audit logs (idempotent)
  const existingAuditCount = await AuditLog.countDocuments({ isDemo: true });
  if (existingAuditCount === 0) {
    await AuditLog.create([
      {
        adminId: admin._id,
        adminName: admin.name,
        action: 'INCIDENT_VERIFIED',
        incidentId: floodMain._id,
        reportId: floodMain.reportId,
        details: { verificationStatus: 'Verified', note: 'Verified simulated waterlogging report.' },
        isDemo: true,
        createdAt: hoursAgo(4.5),
      },
      {
        adminId: admin._id,
        adminName: admin.name,
        action: 'VOLUNTEER_ASSIGNED',
        incidentId: floodMain._id,
        reportId: floodMain.reportId,
        details: { volunteerName: volunteer1.name, taskType: 'Safe Perimeter Warning & Commuter Guidance' },
        isDemo: true,
        createdAt: hoursAgo(4.3),
      },
      {
        adminId: admin._id,
        adminName: admin.name,
        action: 'STATUS_UPDATED',
        incidentId: infraDamage._id,
        reportId: infraDamage.reportId,
        details: { from: 'In Progress', to: 'Resolved' },
        isDemo: true,
        createdAt: hoursAgo(12),
      },
    ]);
  }

  const totalDemoIncidents = await Incident.countDocuments({ isDemo: true });
  const totalDemoAssignments = await Assignment.countDocuments({ isDemo: true });

  // Seed simulated emergency facilities idempotently for GIS map demo layer
  const sampleFacilities = [
    {
      name: '[SIMULATED] Central Community Shelter A',
      category: 'Shelter',
      address: 'Civic Hall Road, Sector 12 (Simulated)',
      city: 'New Delhi (Simulated)',
      phone: 'Use official helpline 112',
      operatingHours: 'Simulated 24x7',
      notes: 'Demonstration record only — not a live operational shelter.',
      coordinates: { type: 'Point', coordinates: [77.2135, 28.6182] },
      verificationStatus: 'Verified',
      verifiedBy: admin._id,
      verifiedAt: new Date(),
      isDemo: true,
    },
    {
      name: '[SIMULATED] Metro Relief & Assistance Hub',
      category: 'Community centre',
      address: 'Park Avenue West (Simulated)',
      city: 'New Delhi (Simulated)',
      phone: 'Use official helpline 112',
      operatingHours: 'Simulated 08:00–20:00',
      notes: 'Demonstration record only — not a live operational facility.',
      coordinates: { type: 'Point', coordinates: [77.2012, 28.6094] },
      verificationStatus: 'Verified',
      verifiedBy: admin._id,
      verifiedAt: new Date(),
      isDemo: true,
    },
    {
      name: '[SIMULATED] East Zone Medical Aid Post',
      category: 'Hospital',
      address: 'Ring Junction East (Simulated)',
      city: 'New Delhi (Simulated)',
      phone: 'Official ambulance: 108 / 112',
      operatingHours: 'Simulated 24x7',
      notes: 'Demonstration record only — contact official 108 / 112 for real emergencies.',
      coordinates: { type: 'Point', coordinates: [77.231, 28.622] },
      verificationStatus: 'Verified',
      verifiedBy: admin._id,
      verifiedAt: new Date(),
      isDemo: true,
    },
  ];

  for (const fac of sampleFacilities) {
    const exists = await EmergencyFacility.findOne({ name: fac.name, isDemo: true });
    if (!exists) {
      await EmergencyFacility.create(fac);
    }
  }

  return {
    seeded: createdIncidents > 0 || createdAssignments > 0,
    message:
      createdIncidents > 0 || createdAssignments > 0
        ? `Simulated hackathon demo dataset synced (${createdIncidents} new incidents, ${createdAssignments} new assignments; total ${totalDemoIncidents} demo incidents, ${totalDemoAssignments} demo assignments).`
        : `Demo dataset already complete (${totalDemoIncidents} simulated incidents, ${totalDemoAssignments} assignments). No duplicates created.`,
    counts: {
      incidents: totalDemoIncidents,
      assignments: totalDemoAssignments,
      accounts: DEMO_ACCOUNTS.length,
    },
    accounts: DEMO_ACCOUNTS.map(({ email, password, role, name }) => ({ email, password, role, name })),
    hackathonDemoAdmin: demoAdminResult,
  };
};
