import http from 'http';
import app from './app.js';
import { env, validateRequiredEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './socket/index.js';
import { ensureHackathonDemoAdmin } from './services/demoSeedService.js';

const startServer = async () => {
  const warnings = validateRequiredEnv();
  for (const w of warnings) {
    console.warn(`[ENV WARNING] ${w}`);
  }

  try {
    await connectDB();
    if (env.DEMO_ADMIN_ENABLED) {
      try {
        const demoRes = await ensureHackathonDemoAdmin();
        console.log(
          `[Demo Admin] ${
            demoRes.skipped
              ? `Skipped (${demoRes.reason})`
              : demoRes.created
              ? `Created ${demoRes.email} (hackathon_demo)`
              : `Verified ${demoRes.email} (hackathon_demo)`
          }`
        );
      } catch (demoErr) {
        console.warn(`[Demo Admin] Startup provisioning skipped: ${demoErr.message}`);
      }
    }
  } catch (err) {
    console.error(`[DB ERROR] ${err.message}`);
    console.error(
      '[SETUP] Copy backend/.env.example to backend/.env and configure MONGODB_URI and JWT_SECRET.'
    );
    process.exit(1);
  }

  const server = http.createServer(app);
  const io = initSocket(server);

  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[CivicShield AI] API & Socket.IO listening on 0.0.0.0:${env.PORT} (${env.NODE_ENV})`);
    console.log(
      `[AI Engine] Mode: ${env.GROQ_API_KEY ? `Groq (${env.GROQ_MODEL})` : 'Transparent rule-based fallback (set GROQ_API_KEY to enable Groq)'}`
    );
  });

  const shutdown = () => {
    console.log('[CivicShield AI] Shutting down gracefully...');
    const forceExit = setTimeout(() => process.exit(0), 10000);
    forceExit.unref?.();
    io.close(() => {
      server.close(() => process.exit(0));
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

startServer();
