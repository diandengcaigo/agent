#!/usr/bin/env node
/**
 * backup-postgres.mjs — pg_dump wrapper for AgentHub PostgreSQL
 *
 * Creates a timestamped SQL dump of the database.
 *
 * Usage:
 *   node scripts/backup-postgres.mjs                    # dump to ./backups/
 *   node scripts/backup-postgres.mjs --output /path/to/dump.sql
 *
 * Environment variables (from .env):
 *   DATABASE_URL  (default: postgresql://agenthub:agenthub@localhost:5432/agenthub)
 *   PG_USER, PG_PASSWORD, PG_DATABASE, PG_PORT, PG_HOST
 *
 * Output:
 *   ./backups/agenthub-YYYY-MM-DD-HHmmss.sql
 */

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const DEFAULT_DB_URL = 'postgresql://agenthub:agenthub@localhost:5432/agenthub';
const DB_URL = process.env.DATABASE_URL || DEFAULT_DB_URL;
const BACKUP_DIR = resolve(process.cwd(), 'backups');

// Parse DATABASE_URL (postgresql://user:pass@host:port/db)
function parseDbUrl(url) {
  const re = /^postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)$/;
  const m = url.match(re);
  if (!m) {
    return {
      user: process.env.PG_USER || 'agenthub',
      password: process.env.PG_PASSWORD || 'agenthub',
      host: process.env.PG_HOST || 'localhost',
      port: process.env.PG_PORT || '5432',
      database: process.env.PG_DATABASE || 'agenthub',
    };
  }
  return { user: m[1], password: m[2], host: m[3], port: m[4], database: m[5] };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function main() {
  // Parse CLI args
  const outputIdx = process.argv.indexOf('--output');
  let outputFile;
  if (outputIdx >= 0 && outputIdx + 1 < process.argv.length) {
    outputFile = resolve(process.argv[outputIdx + 1]);
  } else {
    // Generate timestamped filename
    const now = new Date();
    const ts = now.getFullYear()
      + '-' + String(now.getMonth() + 1).padStart(2, '0')
      + '-' + String(now.getDate()).padStart(2, '0')
      + '-' + String(now.getHours()).padStart(2, '0')
      + String(now.getMinutes()).padStart(2, '0')
      + String(now.getSeconds()).padStart(2, '0');
    if (!existsSync(BACKUP_DIR)) mkdirSync(BACKUP_DIR, { recursive: true });
    outputFile = join(BACKUP_DIR, `agenthub-${ts}.sql`);
  }

  const db = parseDbUrl(DB_URL);

  // Set PGPASSWORD for pg_dump
  const env = { ...process.env, PGPASSWORD: db.password };

  const cmd = [
    'pg_dump',
    `--host=${db.host}`,
    `--port=${db.port}`,
    `--username=${db.user}`,
    `--dbname=${db.database}`,
    '--format=plain',
    '--no-owner',
    '--no-acl',
    '--verbose',
    `--file=${outputFile}`,
  ].join(' ');

  console.log(`[backup-postgres] Dumping database "${db.database}" on ${db.host}:${db.port} ...`);
  console.log(`[backup-postgres] Output: ${outputFile}`);

  try {
    execSync(cmd, { env, stdio: 'inherit', timeout: 300_000 });
    console.log(`[backup-postgres] ✔ Backup completed: ${outputFile}`);
    process.exit(0);
  } catch (err) {
    console.error(`[backup-postgres] ✗ Backup failed: ${err.message}`);
    process.exit(1);
  }
}

main();
