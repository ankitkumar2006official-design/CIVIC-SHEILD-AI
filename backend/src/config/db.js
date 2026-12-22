import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

const LOOPBACK_DNS = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * Workaround for Node.js/c-ares on Windows where virtual/link-local adapters
 * can cause dns.getServers() to fall back to ['127.0.0.1'], failing mongodb+srv://
 * SRV/TXT lookups with ECONNREFUSED even though Windows nslookup succeeds.
 *
 * Preserves MONGODB_URI and credentials untouched.
 * Override or disable anytime via MONGODB_DNS_SERVERS (e.g. "system" or "1.1.1.1,8.8.8.8").
 */
const configureSrvDnsIfNeeded = () => {
  if (!env.MONGODB_URI.startsWith('mongodb+srv://')) return;

  const customRaw = (process.env.MONGODB_DNS_SERVERS || '').trim();
  if (customRaw.toLowerCase() === 'system') return;

  if (customRaw) {
    const customServers = customRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (customServers.length) {
      dns.setServers(customServers);
      console.log(`[DNS] Using configured DNS servers for SRV lookup: ${customServers.join(', ')}`);
    }
    return;
  }

  const currentServers = dns.getServers();
  const onlyLoopbackOrEmpty =
    currentServers.length === 0 || currentServers.every((addr) => LOOPBACK_DNS.has(addr));

  if (onlyLoopbackOrEmpty) {
    const fallbackServers = ['8.8.8.8', '8.8.4.4', '1.1.1.1'];
    dns.setServers(fallbackServers);
    console.log(
      `[DNS] Node.js resolver defaulted to loopback (${currentServers.join(', ') || 'none'}). ` +
        `Switched c-ares SRV/TXT lookup to ${fallbackServers.join(', ')}.`
    );
  }
};

const extractDbNameFromUri = (uri) => {
  const withoutScheme = uri.replace(/^mongodb(\+srv)?:\/\//, '');
  const afterHost = withoutScheme.slice(withoutScheme.lastIndexOf('@') + 1);
  const pathPart = afterHost.split('?')[0];
  const slashIdx = pathPart.indexOf('/');
  if (slashIdx === -1) return '';
  return pathPart.slice(slashIdx + 1).trim();
};

export const connectDB = async () => {
  if (!env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI is not configured. Copy backend/.env.example to backend/.env and add your MongoDB Atlas or local MongoDB connection string.'
    );
  }

  configureSrvDnsIfNeeded();
  mongoose.set('strictQuery', true);

  const uriDbName = extractDbNameFromUri(env.MONGODB_URI);
  const targetDbName = uriDbName || process.env.MONGODB_DB_NAME || 'civicshield';

  const conn = await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    ...(uriDbName ? {} : { dbName: targetDbName }),
  });

  console.log(`[DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

export const isDbConnected = () => mongoose.connection.readyState === 1;
