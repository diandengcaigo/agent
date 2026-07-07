#!/usr/bin/env node
/**
 * restore-postgres.mjs — psql restore wrapper for AgentHub PostgreSQL
 *
 * Restores a SQL dump created by backup-postgres.mjs (or pg_dump).
 * Verifies data integrity by checking table row counts after restore.
 *
 * Usage:
 *   node scripts/restore-postgres.mjs ./backups/agenthub-2026-07-07-123000.sql
 *
 * Environment variables (from .env):
 *   DATABASE_URL  (default: postgresql://agenthub:agenthub@localhost:5432/agenthub)
 *   PG_USER, PG_PASSWORD, PG_DATABASE, PG_PORT, PG_HOST
 *
 * Options:
 *   --force    Skip confirmation prompt
 *   --dry-run  Show what would be done without actually restoring
 */

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const DEFAULT_DB_URL = 'postgresql://agenthub:agenthub@localhost:5432/agenthub';
const DB_URL = process.env.DATABASE_URL || DEFAULT_DB_URL;

// Tables to verify after restore (adjust as needed)
const VERIFY_TABLES = ['projects', 'projectTasks', 'conversations', 'messages', 'agentSkills'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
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

function psqlQuery(db, query) {
  const env = { ...process.env, PGPASSWORD: db.password };
  const cmd = [
    'psql',
    `--host=${db.host}`,
    `--port=${db.port}`,
    `--username=${db.user}`,
    `--dbname=${db.database}`,
    '--tuples-only',
    '--no-align',
    '-c', `"${query.replace(/"/g, '\\"')}"`,
  ].join(' ');

  try {
    return execSync(cmd, { env, timeout: 30_000, encoding: 'utf-8' }).trim();
  } catch {
    return null;
  }
}

function getTableRowCounts(db) {
  const counts = {};
  for (const table of VERIFY_TABLES) {
    const result = psqlQuery(db, `SELECT COUNT(*) FROM "${table}";`);
    if (result !== null) {
      counts[table] = parseInt(result, 10) || 0;
    }
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const force = args.includes('--force');

  // Get dump file path
  const dumpFile = args.find((a) => !a.startsWith('--'));
  if (!dumpFile) {
    console.error('[restore-postgres] Usage: node scripts/restore-postgres.mjs <dump-file.sql> [--force] [--dry-run]');
    process.exit(1);
  }

  const dumpPath = resolve(dumpFile);
  if (!existsSync(dumpPath)) {
    console.error(`[restore-postgres] ✗ Dump file not found: ${dumpPath}`);
    process.exit(1);
  }

  // Validate it looks like a SQL dump
  const header = readFileSync(dumpPath, 'utf-8').slice(0, 200);
  if (!header.includes('PostgreSQL') && !header.includes('CREATE') && !header.includes('COPY')) {
    console.error(`[restore-postgres] ✗ File does not appear to be a valid SQL dump: ${dumpPath}`);
    process.exit(1);
  }

  const db = parseDbUrl(DB_URL);

  console.log(`[restore-postgres] Database: ${db.database} on ${db.host}:${db.port}`);
  console.log(`[restore-postgres] Dump file: ${dumpPath}`);
  console.log('');

  // Confirm
  if (!force && !isDryRun) {
    console.log('⚠  WARNING: This will REPLACE all data in the database!');
    console.log('   Press Ctrl+C to cancel, or wait 5 seconds to continue...');
    try {
      execSync('sleep 5', { timeout: 6000 });
    } catch {
      // user might have hit Ctrl+C
    }
  }

  if (isDryRun) {
    console.log(`[restore-postgres] [DRY-RUN] Would restore: ${dumpPath}`);
    process.exit(0);
  }

  // Restore
  console.log('[restore-postgres] Restoring database...');
  const env = { ...process.env, PGPASSWORD: db.password };

  const restoreCmd = [
    'psql',
    `--host=${db.host}`,
    `--port=${db.port}`,
    `--username=${db.user}`,
    `--dbname=${db.database}`,
    '--set=ON_ERROR_STOP=1',
    `--file=${dumpPath}`,
  ].join(' ');

  try {
    execSync(restoreCmd, { env, stdio: 'inherit', timeout: 600_000 });
    console.log('[restore-postgres] ✔ Restore completed');
  } catch (err) {
    console.error(`[restore-postgres] ✗ Restore failed: ${err.message}`);
    process.exit(1);
  }

  // Verify data integrity
  console.log('');
  console.log('[restore-postgres] Verifying data integrity...');
  const counts = getTableRowCounts(db);

  const expectedTables = VERIFY_TABLES.filter((t) => counts[t] !== undefined);
  const missingTables = VERIFY_TABLES.filter((t) => counts[t] === undefined);

  if (missingTables.length > 0) {
    console.log(`[restore-postgres] ⚠  Could not verify tables: ${missingTables.join(', ')}`);
  }

  if (expectedTables.length === 0) {
    console.warn('[restore-postgres] ⚠  No tables could be verified — database may be empty');
    process.exit(1);
  }

  let totalRows = 0;
  for (const table of expectedTables) {
    console.log(`  ${table}: ${counts[table]} rows`);
    totalRows += counts[table];
  }

  if (totalRows === 0) {
    console.error('[restore-postgres] ✗ All tables are empty — restore may have failed');
    process.exit(1);
  }

  console.log(`[restore-postgres] ✔ Data integrity verified — ${totalRows} total rows across ${expectedTables.length} tables`);
  process.exit(0);
}

main();
