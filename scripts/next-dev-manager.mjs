#!/usr/bin/env node
/**
 * next-dev-manager.mjs — AgentHub Next.js Dev Server Lifecycle Manager
 *
 * One-shot:  kill stale→check ABI→clean .next→start→poll readiness
 * Build mode: kill stale→check ABI→clean .next→build→verify routes
 *
 * Usage:
 *   node scripts/next-dev-manager.mjs            # dev mode (webpack)
 *   node scripts/next-dev-manager.mjs build       # build mode
 *   node scripts/next-dev-manager.mjs dev --turbopack  # dev with turbopack
 *   node scripts/next-dev-manager.mjs kill        # just kill port 3000
 *   node scripts/next-dev-manager.mjs diagnose    # just print ABI/port info
 *
 * Windows-only (MSYS bash / git-bash).
 */

import { spawn, spawnSync, execSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const require = createRequire(import.meta.url)
const PORT = process.env.PORT ?? '3000'
const PROJECT_ROOT = process.cwd()
const NEXT_BIN = path.resolve(PROJECT_ROOT, 'node_modules/next/dist/bin/next')
const NEXT_CONFIG = path.resolve(PROJECT_ROOT, 'next.config.ts')

// ── Utilities ────────────────────────────────────────────────────────────────

function bold(s) { return `\x1b[1m${s}\x1b[22m` }
function green(s) { return `\x1b[32m${s}\x1b[0m` }
function yellow(s) { return `\x1b[33m${s}\x1b[0m` }
function red(s) { return `\x1b[31m${s}\x1b[0m` }
function dim(s) { return `\x1b[2m${s}\x1b[0m` }

function exec(cmd, opts = {}) {
  const result = spawnSync('bash', ['-c', cmd], { encoding: 'utf8', timeout: 30_000, ...opts })
  return { stdout: (result.stdout ?? '').trim(), stderr: (result.stderr ?? '').trim(), status: result.status }
}

function verboseExec(cmd, opts = {}) {
  console.log(dim(`  $ ${cmd}`))
  return exec(cmd, opts)
}

function confirm(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => {
    rl.question(`${question} ${dim('(Y/n)')} `, (ans) => { rl.close(); resolve(ans.toLowerCase() !== 'n') })
  })
}

// ── Phase 1: Port Management ─────────────────────────────────────────────────

function findPortPids(port) {
  const { stdout } = exec(`netstat -ano | grep ":${port} " | grep LISTENING | awk '{print $5}'`)
  if (!stdout) return []
  return [...new Set(stdout.split('\n').map(s => s.trim()).filter(Boolean))]
}

function killPort(port, force = true) {
  const pids = findPortPids(port)
  if (pids.length === 0) {
    console.log(green(`  ✓ Port ${port} is free`))
    return true
  }
  console.log(yellow(`  ⚠ Port ${port} in use by PID(s): ${pids.join(', ')}`))
  for (const pid of pids) {
    const args = ['/F', '/PID', String(pid)]
    console.log(dim(`  $ taskkill ${args.join(' ')}`))
    const result = spawnSync('taskkill', args, { encoding: 'utf8', timeout: 10_000 })
    const output = (result.stderr || result.stdout || '').trim()
    if (result.status === 0) {
      console.log(green(`  ✓ Killed PID ${pid}`))
    } else {
      console.warn(red(`  ✗ Failed to kill PID ${pid}: ${output}`))
      return false
    }
  }
  // Verify port is free
  const remaining = findPortPids(port)
  if (remaining.length > 0) {
    console.warn(red(`  ✗ Port ${port} still held by: ${remaining.join(', ')}`))
    return false
  }
  return true
}

// ── Phase 2: Node & ABI Diagnostics ──────────────────────────────────────────

function detectNodeSetup() {
  const results = {
    systemNode: '',
    systemAbi: '',
    hermesNode: '',
    hermesAbi: '',
    electronNode: '',
    electronAbi: '',
    userPnpm: '',
  }

  // System Node
  const sys = exec('which node && node -v && node -e "process.stdout.write(String(process.versions.modules))"')
  if (sys.status === 0) {
    const parts = sys.stdout.split('\n')
    results.systemNode = parts[1] ?? ''
    results.systemAbi = parts[2] ?? ''
  }

  // Hermes Node
  const hermesPath = '/e/hermes/node/node'
  if (fs.existsSync(hermesPath)) {
    const h = exec(`"${hermesPath}" -v && "${hermesPath}" -e "process.stdout.write(String(process.versions.modules))"`)
    if (h.status === 0) {
      const parts = h.stdout.split('\n')
      results.hermesNode = parts[0] ?? ''
      results.hermesAbi = parts[1] ?? ''
    }
  }

  // ~/bin/pnpm target
  const pnpmPath = path.resolve(process.env.HOME || '~', 'bin/pnpm')
  if (fs.existsSync(pnpmPath)) {
    const link = fs.readFileSync(pnpmPath, 'utf8')
    const match = link.match(/exec\s+(\S+)/)
    results.userPnpm = match ? match[1] : '(unknown)'
  }

  // Electron Node ABI
  try {
    const electronPkg = require('electron/package.json')
    results.electronNode = `electron ${electronPkg.version}`
    // Electron 33 uses ABI 130 — best effort
  } catch { /* electron not installed */ }

  return results
}

function checkBetterSqliteAbi() {
  try {
    const bindingPath = require.resolve('better-sqlite3')
    const testScript = `
const Database = require('${bindingPath}');
const db = new Database(':memory:');
try { console.log(JSON.stringify(db.prepare('select 1 as ok').get())); }
finally { db.close(); }
`
    const { stdout, status } = exec(`node -e "${testScript.replace(/"/g, '\\"')}"`)
    if (status === 0) return { ok: true, result: stdout }
    // Try error message
    const { stderr } = exec(`node -e "try { require('${bindingPath}') } catch(e) { console.error(e.message) }"`)
    const abiMatch = stderr.match(/NODE_MODULE_VERSION (\d+)/)
    return {
      ok: false,
      expectedAbi: abiMatch ? abiMatch[1] : '?',
      error: stderr.slice(0, 200),
    }
  } catch (e) {
    return { ok: false, error: String(e).slice(0, 200) }
  }
}

function diagnose() {
  console.log(`\n${bold('🔍 Dev Server Diagnostics')}\n`)
  const nodeSetup = detectNodeSetup()

  console.log(`${bold('Node.js versions:')}`)
  console.log(`  System Node:  ${nodeSetup.systemNode || red('not found')}  ${dim(`(ABI: ${nodeSetup.systemAbi || '?'})`)}`)
  if (nodeSetup.hermesNode) console.log(`  Hermes Node:  ${nodeSetup.hermesNode}  ${dim(`(ABI: ${nodeSetup.hermesAbi})`)}`)
  if (nodeSetup.userPnpm) console.log(`  ~/bin/pnpm → ${nodeSetup.userPnpm}`)
  if (nodeSetup.electronNode) console.log(`  Electron:     ${nodeSetup.electronNode}`)
  console.log()

  const abi = checkBetterSqliteAbi()
  if (abi.ok) {
    console.log(green('  ✓ better-sqlite3: ABI matches running Node'))
  } else {
    console.log(red(`  ✗ better-sqlite3: ABI mismatch (expects ${abi.expectedAbi || '?'})`))
    console.log(dim(`    ${abi.error}`))
    console.log()
    console.log(yellow('  💡 To rebuild:'))
    console.log(dim('     For System Node v24:'))
    console.log(dim('       node scripts/ensure-node-sqlite.mjs'))
    console.log(dim('     For Hermes Node v22:'))
    console.log(dim('       ~/bin/pnpm rebuild better-sqlite3'))
    console.log()
  }

  // Port status
  const pids = findPortPids(PORT)
  if (pids.length > 0) {
    console.log(yellow(`  ⚠ Port ${PORT}: in use by PID(s) ${pids.join(', ')}`))
  } else {
    console.log(green(`  ✓ Port ${PORT}: free`))
  }

  // Standalone config check
  if (fs.existsSync(NEXT_CONFIG)) {
    const config = fs.readFileSync(NEXT_CONFIG, 'utf8')
    if (config.includes("output: 'standalone'") || config.includes('output: "standalone"')) {
      console.log(yellow('  ⚠ next.config.ts has output: "standalone" — "next start" will fail'))
      console.log(dim('    Use "node .next/standalone/server.js" instead of "next start"'))
    } else {
      console.log(green('  ✓ next.config.ts: no standalone output config'))
    }
  }

  return { nodeSetup, abi }
}

// ── Phase 3: ABI Repair ──────────────────────────────────────────────────────

function rebuildForNode(nodeCmd) {
  console.log(`\n${bold('🔧 Rebuilding better-sqlite3...')}`)
  const { status, stdout, stderr } = spawnSync(nodeCmd, [
    path.resolve('node_modules/.pnpm/node_modules/.pnpm/pnpm/package/bin/pnpm.mjs'),
    'rebuild', 'better-sqlite3',
  ], { encoding: 'utf8', timeout: 120_000, cwd: PROJECT_ROOT })
  if (status === 0) {
    console.log(green('  ✓ Rebuild succeeded'))
    return true
  } else {
    console.warn(red(`  ✗ Rebuild failed: ${(stderr || stdout).slice(0, 300)}`))
    return false
  }
}

function ensureAbiMatch(abiInfo, targetAbi) {
  if (abiInfo.ok) {
    console.log(green('  ✓ better-sqlite3 ABI already matches'))
    return true
  }
  const answer = confirm(`${yellow('ABI mismatch detected. Rebuild now?')}`)
  if (!answer) {
    console.log(yellow('  ⏭ Skipping rebuild — dev server may fail on DB endpoints'))
    return false
  }
  return rebuildForNode('node')
}

// ── Phase 4: .next Cache ───────────────────────────────────────────────

function cleanNextCache(force = false) {
  const nextDir = path.resolve(PROJECT_ROOT, '.next')
  if (!fs.existsSync(nextDir)) {
    console.log(green('  ✓ No .next cache to clean'))
    return true
  }
  const doit = force || confirm(`${yellow('.next/ exists — clean cache?')}`)
  if (!doit) {
    console.log(yellow('  ⏭ Keeping .next/ — stale cache may cause issues'))
    return false
  }
  fs.rmSync(nextDir, { recursive: true, force: true })
  console.log(green('  ✓ .next/ cleaned'))
  return true
}

// ── Phase 5: Start Dev Server ──────────────────────────────────────────

function startDevServer(useWebpack = true) {
  const args = [NEXT_BIN, 'dev']
  if (useWebpack) args.push('--webpack')
  args.push('-p', PORT)

  console.log(`\n${bold(`🚀 Starting dev server (${useWebpack ? 'webpack' : 'turbopack'}) on port ${PORT}...`)}`)
  console.log(dim(`  $ node ${args.join(' ')}`))
  console.log()

  const child = spawn('node', args, {
    cwd: PROJECT_ROOT,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: {
      ...process.env,
      NODE_OPTIONS: process.env.NODE_OPTIONS ?? '--max-old-space-size=8192',
    },
  })

  // Poll for readiness
  const startTime = Date.now()
  const maxWait = 60_000 // 60 seconds
  const pollInterval = 2000 // 2 seconds

  function poll() {
    const elapsed = Date.now() - startTime
    if (elapsed > maxWait) {
      console.log(yellow(`\n  ⚠ Dev server not ready after ${maxWait / 1000}s`))
      console.log(yellow('  Check for errors above or run diagnostics:'))
      console.log(dim('    node scripts/next-dev-manager.mjs diagnose'))
      return
    }

    const { stdout } = exec(`curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:${PORT}/ 2>/dev/null || echo "000"`)
    if (stdout !== '000' && stdout !== '') {
      console.log(green(`\n  ✓ Dev server ready at http://localhost:${PORT} (${elapsed / 1000}s, HTTP ${stdout})`))
      console.log(dim(`  PID: ${child.pid}`))
      return
    }

    // Show progress dots
    process.stdout.write(dim('.'))
    setTimeout(poll, pollInterval)
  }

  setTimeout(poll, 3000)
  return child
}

// ── Phase 6: Build Mode ───────────────────────────────────────────────

function runBuild() {
  console.log(`\n${bold('🏗️ Running production build...')}\n`)

  // Step 1: Ensure SQLite binding (electron)
  console.log(`${dim('Step 1: Ensuring SQLite binding...')}`)
  const { status: s1, stderr: e1 } = spawnSync('node', ['scripts/ensure-electron-sqlite.mjs'], {
    encoding: 'utf8', timeout: 120_000, cwd: PROJECT_ROOT,
  })
  if (s1 !== 0) {
    console.warn(red(`  ✗ ensure-electron-sqlite failed: ${(e1 || '').slice(0, 200)}`))
    console.log(yellow('  Continuing anyway — build may work with current SQLite ABI'))
  } else {
    console.log(green('  ✓ SQLite binding ok'))
  }

  // Step 2: Run next build via run-electron-node
  console.log(`${dim('Step 2: next build (via electron node)...')}`)
  const child = spawn('node', ['scripts/run-electron-node.mjs', NEXT_BIN, 'build'], {
    cwd: PROJECT_ROOT,
    stdio: 'inherit',
    timeout: 600_000,
  })
  child.on('exit', (code) => {
    if (code === 0) {
      console.log(green('\n  ✓ Build succeeded'))
    } else {
      console.error(red(`\n  ✗ Build failed (exit code ${code})`))
    }
  })
}

// ── Main ──────────────────────────────────────────────────────────────

async function main() {
  const mode = process.argv[2] ?? 'dev'

  if (mode === 'kill') {
    console.log(`\n${bold('💀 Killing port ' + PORT)}`)
    killPort(PORT, true)
    return
  }

  if (mode === 'diagnose' || mode === 'diag') {
    diagnose()
    return
  }

  if (mode === 'build') {
    killPort(PORT, true)
    cleanNextCache(true)
    runBuild()
    return
  }

  if (mode === 'dev' || mode === 'start') {
    const useTurbopack = process.argv.includes('--turbopack')

    console.log(`\n${bold('╔══════════════════════════════════════════╗')}`)
    console.log(`${bold('║   AgentHub Next.js Dev Server Launcher   ║')}`)
    console.log(`${bold('╚══════════════════════════════════════════╝')}\n`)

    // Phase 1: Kill stale processes
    console.log(`${bold('Step 1/5: Kill stale processes')}`)
    killPort(PORT)

    // Phase 2: Diagnose
    console.log(`\n${bold('Step 2/5: Check Node ABI')}`)
    const { abi } = diagnose()

    // Phase 3: Rebuild if needed
    console.log(`\n${bold('Step 3/5: Ensure SQLite binding')}`)
    ensureAbiMatch(abi, '')

    // Phase 4: Clean cache
    console.log(`\n${bold('Step 4/5: Clean .next cache')}`)
    cleanNextCache()

    // Phase 5: Start
    console.log(`\n${bold('Step 5/5: Start dev server')}`)
    startDevServer(!useTurbopack)

    return
  }

  // Default: show help
  console.log(`
${bold('next-dev-manager.mjs — AgentHub Next.js Dev Server Lifecycle')}

${dim('Usage:')}
  node scripts/next-dev-manager.mjs            ${dim('# start dev (webpack)')}
  node scripts/next-dev-manager.mjs dev         ${dim('# same as above')}
  node scripts/next-dev-manager.mjs dev --turbopack  ${dim('# dev with turbopack')}
  node scripts/next-dev-manager.mjs build       ${dim('# production build')}
  node scripts/next-dev-manager.mjs kill        ${dim('# kill port 3000')}
  node scripts/next-dev-manager.mjs diagnose    ${dim('# ABI/port diagnostics')}
`)
}

main().catch((err) => {
  console.error(red(`Fatal error: ${err.message}`))
  process.exit(1)
})
