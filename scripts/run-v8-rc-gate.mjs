#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { performance } from 'node:perf_hooks'

const stages = [
  {
    name: 'Transient cleanup',
    kind: 'cleanup',
  },
  {
    name: 'Node ABI prepare',
    command: 'pnpm',
    args: ['sqlite:ensure:node'],
  },
  {
    name: 'Typecheck',
    command: 'pnpm',
    args: ['typecheck'],
  },
  {
    name: 'Lint',
    command: 'pnpm',
    args: ['lint'],
  },
  {
    name: 'Unit / Integration',
    command: 'pnpm',
    // Vitest parallel workers can contend on the shared SQLite file during
    // release-gate runs; keep the coverage full but force a deterministic
    // single-worker execution here.
    args: ['exec', 'vitest', 'run', '--maxWorkers=1'],
  },
  {
    name: 'Electron ABI prepare',
    command: 'pnpm',
    args: ['electron:rebuild'],
  },
  {
    name: 'Build',
    command: 'pnpm',
    args: ['build'],
  },
  {
    name: 'V8 Playwright: commercialization',
    command: 'pnpm',
    args: ['exec', 'playwright', 'test', 'e2e/v8-commercialization.spec.ts', '--config=playwright.v8.config.ts', '--reporter=line'],
  },
  {
    name: 'V8 Playwright: federation partner onboarding',
    command: 'pnpm',
    args: [
      'exec',
      'playwright',
      'test',
      'e2e/v8-federation-partner-onboarding.spec.ts',
      '--config=playwright.v8.config.ts',
      '--reporter=line',
    ],
  },
  {
    name: 'V8 Playwright: federation runtime',
    command: 'pnpm',
    args: ['exec', 'playwright', 'test', 'e2e/v8-federation-runtime.spec.ts', '--config=playwright.v8.config.ts', '--reporter=line'],
  },
  {
    name: 'V8 Playwright: industry packs',
    command: 'pnpm',
    args: ['exec', 'playwright', 'test', 'e2e/v8-industry-packs.spec.ts', '--config=playwright.v8.config.ts', '--reporter=line'],
  },
  {
    name: 'Production audit',
    command: 'pnpm',
    args: ['audit', '--prod', '--registry=https://registry.npmjs.org/'],
  },
  {
    name: 'Diff check',
    command: 'git',
    args: ['diff', '--check'],
  },
  {
    name: 'Workspace clean check',
    command: 'git',
    args: ['status', '--short'],
    captureOutput: true,
  },
]

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error))
  process.exit(1)
})

async function main() {
  for (const stage of stages) {
    if (stage.kind === 'cleanup') {
      runCleanupStage(stage.name)
    } else {
      runStage(stage)
    }
  }
  console.log('\nRC gate complete.')
}

function runCleanupStage(name) {
  const started = performance.now()
  console.log(`\n>>> ${name} START`)
  for (const target of [path.resolve('.next/dev'), path.resolve('test-results'), path.resolve('playwright-report')]) {
    rmSync(target, { recursive: true, force: true })
  }
  const elapsed = formatDuration(performance.now() - started)
  console.log(`<<< ${name} PASS in ${elapsed}`)
}

function runStage(stage) {
  const started = performance.now()
  console.log(`\n>>> ${stage.name} START`)
  const [command, args] = resolveCommand(stage.command, stage.args)
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    env: process.env,
    shell: process.platform === 'win32' && (command === 'pnpm' || command === 'corepack'),
    stdio: stage.captureOutput ? 'pipe' : 'inherit',
  })
  const elapsed = formatDuration(performance.now() - started)

  if (result.error) {
    console.error(`!!! ${stage.name} FAILED after ${elapsed}`)
    throw result.error
  }

  if (stage.captureOutput) {
    const stdout = result.stdout ?? ''
    const stderr = result.stderr ?? ''
    if (stdout.trim()) process.stdout.write(`${stdout}${stdout.endsWith('\n') ? '' : '\n'}`)
    if (stderr.trim()) process.stderr.write(`${stderr}${stderr.endsWith('\n') ? '' : '\n'}`)
    if (stdout.trim()) {
      console.error(`!!! ${stage.name} FAILED after ${elapsed}`)
      throw new Error(`${stage.name} produced unexpected workspace changes:\n${stdout.trim()}`)
    }
  }

  if (result.status !== 0) {
    console.error(`!!! ${stage.name} FAILED after ${elapsed}`)
    process.exit(result.status ?? 1)
  }

  console.log(`<<< ${stage.name} PASS in ${elapsed}`)
}

function formatDuration(ms) {
  return `${(ms / 1000).toFixed(2)}s`
}

function resolveCommand(command, args) {
  if (command !== 'pnpm') {
    return [command, args]
  }
  return ['corepack', ['pnpm', ...args]]
}
