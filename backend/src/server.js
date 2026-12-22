import http from 'http';
import app from './app.js';
import { env, validateRequiredEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './socket/index.js';

const startServer = async () => {
  const warnings = validateRequiredEnv();
  for (const w of warnings) {
    console.warn(`[ENV WARNING] ${w}`);
  }

  try {
    await connectDB();
  } catch (err) {
    console.error(`[DB ERROR] ${err.message}`);
    console.error(
      '[SETUP] Copy backend/.env.example to backend/.env and configure MONGODB_URI and JWT_SECRET.'
    );
    process.exit(1);
  }

  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.PORT, () => {
    console.log(`[CivicShield AI] API & Socket.IO listening on http://localhost:${env.PORT}`);
    console.log(
      `[AI Engine] Mode: ${env.GROQ_API_KEY ? `Groq (${env.GROQ_MODEL})` : 'Transparent rule-based fallback (set GROQ_API_KEY to enable Groq)'}`
    );
  });

  const shutdown = () => {
    console.log('[CivicShield AI] Shutting down gracefully...');
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

startServer();
