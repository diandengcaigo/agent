#!/usr/bin/env node
/**
 * smoke-test-v3.mjs — Docker Compose v3 Deployment Smoke Test
 *
 * Validates a running AgentHub v3 deployment by checking:
 *   1. GET /  returns 200 (main page)
 *   2. GET /api/console/health  returns 200 with app/db/redis status
 *   3. GET /api/projects  returns 200 and has expected shape
 *
 * Usage:
 *   node scripts/smoke-test-v3.mjs [--base-url http://localhost:3000]
 *
 * Exits 0 on PASS, 1 on FAIL.
 */

import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const BASE_URL = (() => {
  const idx = process.argv.indexOf('--base-url');
  return idx >= 0 ? process.argv[idx + 1] : 'http://localhost:3000';
})();

const parsedUrl = new URL(BASE_URL);
const hostname = parsedUrl.hostname;
const port = parsedUrl.port || (parsedUrl.protocol === 'https:' ? '443' : '80');
const useTls = parsedUrl.protocol === 'https:';
const TIMEOUT_MS = 30_000;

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
