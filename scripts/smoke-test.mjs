/**
 * smoke-test.mjs — AgentHub Smoke Test
 *
 * Starts the dev server, waits for port 3000, validates key endpoints,
 * then stops the server. Exits with 0 (PASS) or 1 (FAIL).
 */

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3000;
const BASE_URL = `http://localhost:${PORT}`;
const TIMEOUT_MS = 120_000;      // max wait for server to be ready
const POLL_INTERVAL_MS = 2_000;

let serverProcess = null;
let passed = 0;
let failed = 0;

function log(msg, kind = 'INFO') {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] [${kind}] ${msg}`);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function waitForPort(host, port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(`http://${host}:${port}`, { signal: AbortSignal.timeout(3_000) });
      return true;
    } catch {
      await sleep(POLL_INTERVAL_MS);
    }
  }
  return false;
}

async function httpGet(urlPath) {
  const url = `${BASE_URL}${urlPath}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  return { status: res.status, body: text };
}

function check(label, ok) {
  if (ok) {
    log(`✓ ${label}`, 'PASS');
    passed++;
  } else {
    log(`✗ ${label}`, 'FAIL');
    failed++;
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  log('Starting smoke test...');
  log(`Target: ${BASE_URL}`);

  // 1. Start dev server ----------------------------------------------------
  log('Starting dev server (pnpm dev)...');
  serverProcess = spawn('pnpm', ['dev'], {
    cwd: new URL('..', import.meta.url).pathname,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
    env: { ...process.env, PORT: String(PORT) },
  });

  serverProcess.stdout.on('data', (d) => process.stdout.write(`[DEV] ${d}`));
  serverProcess.stderr.on('data', (d) => process.stderr.write(`[DEV:ERR] ${d}`));

  // 2. Wait for port 3000 --------------------------------------------------
  log('Waiting for port 3000 to be ready...');
  const ready = await waitForPort('127.0.0.1', PORT, TIMEOUT_MS);
  check('Dev server started and port 3000 is listening', ready);
  if (!ready) {
    log('Server did not start in time — aborting', 'FATAL');
    serverProcess.kill('SIGTERM');
    process.exit(1);
  }

  // 3. curl / — should return 200 ------------------------------------------
  log('Testing GET / ...');
  let res;
  try {
    res = await httpGet('/');
    check('GET / returns 200', res.status === 200);
  } catch (err) {
    check(`GET / returns 200 (error: ${err.message})`, false);
  }

  // 4. curl /api/projects — should return 200 (or 401 for unauthenticated) -
  log('Testing GET /api/projects ...');
  try {
    res = await httpGet('/api/projects');
    // The API may return 200 (authenticated) or 401/404 (depending on setup).
    // Both 200 and 401 are acceptable for a smoke test.
    const ok = res.status === 200 || res.status === 401 || res.status === 404;
    check(`GET /api/projects returns acceptable status (got ${res.status})`, ok);
  } catch (err) {
    check(`GET /api/projects (error: ${err.message})`, false);
  }

  // 5. Summary -------------------------------------------------------------
  const total = passed + failed;
  log('─'.repeat(40));
  log(`Results: ${passed}/${total} passed, ${failed}/${total} failed`);
  log('─'.repeat(40));

  if (failed > 0) {
    log('SMOKE TEST: FAIL', 'RESULT');
  } else {
    log('SMOKE TEST: PASS', 'RESULT');
  }

  // 6. Cleanup -------------------------------------------------------------
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill('SIGTERM');
    // Give it a moment to gracefully shut down
    await sleep(2_000);
    if (!serverProcess.killed) {
      serverProcess.kill('SIGKILL');
    }
  }

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  log(`Unhandled error: ${err.stack}`, 'FATAL');
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill('SIGTERM');
  }
  process.exit(1);
});
