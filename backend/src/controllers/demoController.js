import { env } from '../config/env.js';
import { DEMO_ACCOUNTS, seedDemoData } from '../services/demoSeedService.js';
import { recordAuditLog } from '../services/auditService.js';

export const getDemoInfo = (_req, res) => {
  res.json({
    success: true,
    allowReset: env.ALLOW_DEMO_RESET,
    note: 'Simulated hackathon demonstration accounts and incidents are strictly labelled [DEMO] / isDemo:true.',
    accounts: DEMO_ACCOUNTS.map(({ name, email, password, role }) => ({
      name,
      email,
      password,
      role,
    })),
    scenarioSteps: [
      'Citizen reports flooding near fictional Sector 12 Underpass.',
      'Citizen uploads an incident photograph (optional simulated upload).',
      'AI engine classifies category, preliminary severity & generates summary.',
      'Potential Hindi duplicate report (CS-DEMO-1002) is linked automatically.',
      'Incident marker appears on the interactive Leaflet map.',
      'Administrator verifies report and checks AI vs verified distinction.',
      'Administrator assigns volunteer with safety notice.',
      'Volunteer accepts assignment and updates progress.',
      'Administrator reviews status and updates progress.',
      'Incident is marked Resolved with full audit log history.',
    ],
  });
};

export const resetDemoData = async (req, res, next) => {
  try {
    if (!env.ALLOW_DEMO_RESET) {
      return res.status(403).json({
        success: false,
        message: 'Demo reset is disabled in this environment.',
      });
    }

    const result = await seedDemoData({ reset: true });

    await recordAuditLog({
      admin: req.user,
      action: 'DEMO_DATA_RESET',
      details: { message: result.message },
      isDemo: true,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};
