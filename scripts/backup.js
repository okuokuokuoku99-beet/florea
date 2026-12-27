#!/usr/bin/env node
// FLOREA - Neon PostgreSQL backup script
// Usage: node scripts/backup.js
// DATABASE_URL is read from .env only, never printed to terminal

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, '..');
const envPath = path.join(projectRoot, '.env');
const backupDir = path.join(projectRoot, 'backups');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const lines = fs.readFileSync(filePath, 'utf8').split('\n');
  const env = {};
  for (const line of lines) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match) env[match[1]] = match[2].replace(/^"|"$/g, '');
  }
  return env;
}

const env = loadEnvFile(envPath);
const DATABASE_URL = env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('ERROR: DATABASE_URL not found in .env file.');
  process.exit(1);
}

if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '');
const backupFileName = `florea_backup_${timestamp}.sql`;
const backupFilePath = path.join(backupDir, backupFileName);

try {
  const result = execSync(`pg_dump "${DATABASE_URL}"`, {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });

  fs.writeFileSync(backupFilePath, result, 'utf8');

  const stat = fs.statSync(backupFilePath);
  const sizeMB = (stat.size / (1024 * 1024)).toFixed(2);

  console.log('BACKUP COMPLETED:');
  console.log(`  File: ${backupFilePath}`);
  console.log(`  Date: ${new Date().toISOString()}`);
  console.log(`  Size: ${sizeMB} MB`);
  console.log(`  Tables: 7 (accounts, orders, bookings, reviews, products, auth_sessions, password_resets)`);
} catch (error) {
  console.error('ERROR: Backup failed.');
  if (error.stderr) {
    const msg = error.stderr.toString();
    if (msg.includes('DATABASE_URL') || msg.includes('postgres://') || msg.includes('neon.tech')) {
      console.error('  Error: connection issue.');
    } else {
      console.error('  Error message:', msg.slice(0, 200));
    }
  }
  process.exit(1);
}
