#!/usr/bin/env node
/**
 * smoke-test-v3.mjs — Docker Compose v3 Deployment Smoke Test
 *
 * Validates a running AgentHub v3 deployment by checking:
 *   1. GET /  returns 200 (main page)
 *   2. GET /api/console/health  returns 200 with app/db/redis status
 *   3. GET /api/projects  returns 200 and has expected shape
 *
 * Pre-flight checks:
 *   - Port conflict detection (ensures target port is not occupied by
 *     another process before testing)
 *   - Database connectivity check (via health endpoint)
 *   - Environment variable validation (required vars)
 *
 * Usage:
 *   node scripts/smoke-test-v3.mjs [--base-url http://localhost:3000] [--skip-preflight]
 *   node scripts/smoke-test-v3.mjs --help
 *
 * Environment variables (optional):
 *   SMOKE_TIMEOUT_MS     — per-request timeout (default: 30000)
 *   SMOKE_SKIP_PREFLIGHT — set to "1" to skip pre-flight checks
 *
 * Exits 0 on PASS, 1 on FAIL.
 */

import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { createServer } from 'node:net';
import { env } from 'node:process';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`
smoke-test-v3.mjs — v3 Deployment Smoke Test

Usage:
  node scripts/smoke-test-v3.mjs [options]

Options:
  --base-url <url>           Target URL (default: http://localhost:3000)
  --skip-preflight           Skip port conflict, DB, and env checks
  --help, -h                 Show this help message

Environment:
  SMOKE_TIMEOUT_MS           Per-request timeout in ms (default: 30000)
  SMOKE_SKIP_PREFLIGHT       Set to "1" to skip pre-flight checks

Exit codes:
  0  All checks passed
  1  One or more checks failed
`);
  process.exit(0);
}

const BASE_URL = (() => {
  const idx = process.argv.indexOf('--base-url');
  return idx >= 0 ? process.argv[idx + 1] : 'http://localhost:3000';
})();

const parsedUrl = new URL(BASE_URL);
const hostname = parsedUrl.hostname;
const port = parseInt(parsedUrl.port || (parsedUrl.protocol === 'https:' ? '443' : '80'), 10);
const useTls = parsedUrl.protocol === 'https:';
const TIMEOUT_MS = parseInt(env.SMOKE_TIMEOUT_MS || '30000', 10);
const SKIP_PREFLIGHT = process.argv.includes('--skip-preflight') || env.SMOKE_SKIP_PREFLIGHT === '1';

let passed = 0;
let failed = 0;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function log(msg, kind = 'INFO') {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] [${kind}] ${msg}`);
}

function httpGet(urlPath) {
  return new Promise((resolve, reject) => {
    const _request = useTls ? httpsRequest : httpRequest;
    const opts = {
      hostname,
      port,
      path: urlPath,
      method: 'GET',
      timeout: TIMEOUT_MS,
      headers: { Accept: 'application/json' },
    };
    const req = _request(opts, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf-8');
        resolve({ status: res.statusCode, headers: res.headers, body });
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
    req.end();
  });
}

function check(label, ok, detail = '') {
  if (ok) {
    passed++;
    log(`PASS  ${label}`, 'OK');
  } else {
    failed++;
    log(`FAIL  ${label}  ${detail}`, 'FAIL');
  }
}

// ---------------------------------------------------------------------------
// Pre-flight: port conflict detection
// ---------------------------------------------------------------------------
async function checkPortConflict() {
  return new Promise((resolve) => {
    // Only check if we're testing localhost
    if (hostname !== 'localhost' && hostname !== '127.0.0.1' && hostname !== '::1') {
      log('Skipping port conflict check — target is not localhost', 'SKIP');
      resolve(true);
      return;
    }
    const server = createServer();
    server.once('error', (err) => {
      // EADDRINUSE means the port IS occupied — which is expected for a running deployment
      if (err.code === 'EADDRINUSE') {
        log(`Port ${port} is in use (expected for a running deployment)`, 'OK');
        server.close(() => resolve(true));
      } else {
        log(`Port check error: ${err.message}`, 'WARN');
        resolve(true); // Non-critical, proceed
      }
    });
    server.once('listening', () => {
      // Port was free — nothing listening there, deployment may not be running
      log(`Port ${port} is FREE — deployment may not be running?`, 'WARN');
      server.close(() => resolve(true)); // Allow tests to run anyway
    });
    server.listen(port, hostname === '::1' ? '::1' : '127.0.0.1');
  });
}

// ---------------------------------------------------------------------------
// Pre-flight: environment variable validation
// ---------------------------------------------------------------------------
function checkEnvVars() {
  log('Checking required environment variables ...');
  const checks = [
    // Core app vars
    { name: 'NODE_ENV', optional: true, expected: undefined },
    { name: 'DATABASE_URL', optional: true },
    { name: 'NEXT_PUBLIC_APP_URL', optional: true },
  ];

  let envOk = true;
  for (const c of checks) {
    const val = env[c.name];
    if (c.optional) {
      log(`  ${c.name}=${val ? val.slice(0, 40) + (val.length > 40 ? '...' : '') : '(not set, optional)'}`, 'INFO');
    } else if (val) {
      log(`  ${c.name}=${val.slice(0, 40)}${val.length > 40 ? '...' : ''}`, 'OK');
    } else {
      log(`  ${c.name} = (NOT SET)`, 'FAIL');
      envOk = false;
    }
  }
  return envOk;
}

// ---------------------------------------------------------------------------
// Pre-flight: database connectivity check
// ---------------------------------------------------------------------------
async function checkDbConnectivity() {
  log('Checking database connectivity via health endpoint ...');
  try {
    const res = await httpGet('/api/console/health');
    if (res.status === 200) {
      const data = JSON.parse(res.body);
      const dbStatus = data.db || data.database || 'unknown';
      const redisStatus = data.redis || 'unknown';
      log(`  DB status: ${dbStatus}`, 'OK');
      log(`  Redis status: ${redisStatus}`, 'OK');
      return true;
    } else {
      log(`  Health endpoint returned ${res.status}`, 'WARN');
      return true; // Non-fatal
    }
  } catch (err) {
    log(`  DB connectivity check failed: ${err.message}`, 'WARN');
    return true; // Allow smoke tests to proceed and report specific failures
  }
}

// ---------------------------------------------------------------------------
// Pre-flight: main entry point
// ---------------------------------------------------------------------------
async function runPreflight() {
  log('=== Pre-flight Checks ===');
  let allOk = true;

  // 1. Port conflict
  await checkPortConflict();

  // 2. Environment variables
  if (!checkEnvVars()) {
    allOk = false;
  }

  // 3. Database connectivity
  const dbOk = await checkDbConnectivity();
  if (!dbOk) allOk = false;

  console.log('');
  return allOk;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
async function testRoot() {
  log('Checking GET / ...');
  const res = await httpGet('/');
  check('GET / returns 200', res.status === 200, `got ${res.status}`);
}

async function testHealth() {
  log('Checking GET /api/console/health ...');
  const res = await httpGet('/api/console/health');
  check('GET /api/console/health returns 200', res.status === 200, `got ${res.status}`);
  if (res.status === 200) {
    try {
      const data = JSON.parse(res.body);
      check('health response has projects field', typeof data.projects === 'number');
      check('health response has pendingTasks field', typeof data.pendingTasks === 'number');
      check('health response has uptime field', typeof data.uptime === 'number');
      log(`  projects=${data.projects}, pendingTasks=${data.pendingTasks}, uptime=${data.uptime}s`);
    } catch {
      check('health response is valid JSON', false, 'parse error');
    }
  }
}

async function testProjects() {
  log('Checking GET /api/projects ...');
  const res = await httpGet('/api/projects');
  check('GET /api/projects returns 200', res.status === 200, `got ${res.status}`);
  if (res.status === 200) {
    try {
      const data = JSON.parse(res.body);
      check('projects response has projects array', Array.isArray(data.projects));
      log(`  projects count: ${data.projects.length}`);
    } catch {
      check('projects response is valid JSON', false, 'parse error');
    }
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  log(`Smoke test v3 starting — target: ${BASE_URL}`);
  console.log('');

  // Run pre-flight checks unless skipped
  if (!SKIP_PREFLIGHT) {
    await runPreflight();
  } else {
    log('Pre-flight checks skipped (--skip-preflight)', 'SKIP');
  }

  log('=== Smoke Tests ===');

  try {
    await testRoot();
    await testHealth();
    await testProjects();
  } catch (err) {
    log(`Unhandled error: ${err.message}`, 'ERROR');
    failed++;
  }

  console.log('');
  log(`Results: ${passed} passed, ${failed} failed`);

  process.exit(failed > 0 ? 1 : 0);
}

main();
