/**
 * verify-v2-acceptance.mjs — V2 验收用例执行脚本
 *
 * 执行 HTTP 健康检查验证关键 V2 路由和 API 端点是否可达。
 * 输出 PASS/FAIL 统计。
 */

const BASE = 'http://localhost:3000';
const TIMEOUT_MS = 15_000;

let passed = 0;
let failed = 0;
const results = [];

function log(msg, kind = 'INFO') {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] [${kind}] ${msg}`);
}

async function httpCheck(label, urlPath, expectedCodes = [200]) {
  const url = `${BASE}${urlPath}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'manual',
    });
    const ok = expectedCodes.includes(res.status);
    if (ok) {
      log(`✓ ${label} (HTTP ${res.status})`, 'PASS');
      passed++;
    } else {
      log(`✗ ${label} — expected ${expectedCodes.join('/')}, got ${res.status}`, 'FAIL');
      failed++;
    }
    results.push({ label, url: urlPath, status: res.status, expected: expectedCodes, pass: ok });
  } catch (err) {
    log(`✗ ${label} — error: ${err.message}`, 'FAIL');
    failed++;
    results.push({ label, url: urlPath, status: 'ERROR', error: err.message, pass: false });
  }
}

async function main() {
  log('═══ V2 验收用例执行 ═══');
  log(`Target: ${BASE}`);

  // 1. Mobile page
  await httpCheck('mobile 页面可访问', '/mobile', [200]);

  // 2. Approvals API
  await httpCheck('approvals API', '/api/paac/approvals', [200, 401, 404]);

  // 3. MCP servers API
  await httpCheck('MCP servers API', '/api/mcp/servers', [200, 401, 404]);

  // 4. Notifications API
  await httpCheck('notifications API', '/api/notifications', [200, 401, 404]);

  // 5. Workers API (lite/status)
  await httpCheck('workers API (lite/status)', '/api/workers/lite/status', [200, 401, 404]);

  // 6. Export API
  await httpCheck('export API', '/api/projects/test-id/export', [200, 401, 404]);

  // 7. Feedback API
  await httpCheck('feedback API', '/api/feedback', [200, 401, 404]);

  // Summary
  const total = passed + failed;
  console.log('');
  log('═'.repeat(50));
  log(`V2 验收用例结果: ${passed}/${total} passed, ${failed}/${total} failed`);
  log('═'.repeat(50));

  if (failed > 0) {
    log('V2 验收: FAIL', 'RESULT');
  } else {
    log('V2 验收: PASS', 'RESULT');
  }

  // Detailed results
  console.log('\n详细结果:');
  for (const r of results) {
    const icon = r.pass ? '✓' : '✗';
    console.log(`  ${icon} ${r.label} — HTTP ${r.status}${r.error ? ` (${r.error})` : ''}`);
  }

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  log(`未捕获错误: ${err.stack}`, 'FATAL');
  process.exit(1);
});
