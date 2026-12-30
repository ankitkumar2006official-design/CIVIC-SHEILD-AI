import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env reliably regardless of the current working directory.
// Does not override environment variables already set by the host (e.g., Render).
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173'];
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  GROQ_API_KEY: process.env.GROQ_API_KEY || '',
  GROQ_MODEL: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  GROQ_VISION_MODEL: process.env.GROQ_VISION_MODEL || '',
  CLIENT_URLS: parseOrigins(process.env.CLIENT_URL),
  ALLOW_DEMO_RESET: process.env.ALLOW_DEMO_RESET !== 'false',
  DEMO_ADMIN_ENABLED: process.env.DEMO_ADMIN_ENABLED === 'true',
  DEMO_ADMIN_EMAIL: (process.env.DEMO_ADMIN_EMAIL || 'admin.demo@civicshield.ai').trim().toLowerCase(),
  DEMO_ADMIN_PASSWORD: process.env.DEMO_ADMIN_PASSWORD || '',
  ADMIN_BOOTSTRAP_EMAIL: (process.env.ADMIN_BOOTSTRAP_EMAIL || 'ankitkumar2006official@gmail.com').trim().toLowerCase(),
  ADMIN_BOOTSTRAP_PASSWORD: process.env.ADMIN_BOOTSTRAP_PASSWORD || '',
};

export const validateRequiredEnv = () => {
  const warnings = [];
  if (!env.MONGODB_URI) {
    warnings.push('MONGODB_URI is not set. Database connection will fail until configured in backend/.env.');
  }
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) {
    warnings.push('JWT_SECRET is missing or weak (<16 chars). Set a strong random secret in backend/.env.');
  }
  if (!env.GROQ_API_KEY) {
    warnings.push('GROQ_API_KEY is not set. AI engine will operate in transparent rule-based fallback mode.');
  }
  return warnings;
};
