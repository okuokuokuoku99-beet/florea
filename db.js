import { Pool } from 'pg';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

// Load .env securely (server-side only). Never expose DATABASE_URL to frontend.
try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(path.join(root, '.env'));
  }
} catch (error) {
  if (error?.code !== 'ENOENT') console.warn('Could not load .env:', error.message);
}
try {
  const dotenv = await import('dotenv');
  dotenv.config({ path: path.join(root, '.env') });
} catch {
  // dotenv not installed; relying on process.loadEnvFile / process.env
}

const DATABASE_URL = process.env.DATABASE_URL;

let pool = null;

if (!DATABASE_URL) {
  console.error('DATABASE_URL is not set. Add it to .env (server-side only). PostgreSQL pool is disabled.');
} else {
  const ssl = /neon\.tech|sslmode=require/i.test(DATABASE_URL)
    ? { rejectUnauthorized: false }
    : undefined;

  pool = new Pool({
    connectionString: DATABASE_URL,
    ssl,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  pool.on('error', (error) => {
    console.error('PostgreSQL pool error:', error.message);
  });
}

export { pool };

export async function query(text, params = []) {
  if (!pool) {
    throw new Error('PostgreSQL pool is not configured (DATABASE_URL missing).');
  }
  try {
    return await pool.query(text, params);
  } catch (error) {
    console.error('PostgreSQL query failed:', error.message, 'code:', error.code);
    throw error;
  }
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
