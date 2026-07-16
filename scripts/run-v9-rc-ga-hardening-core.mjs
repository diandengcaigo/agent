import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { performance } from 'node:perf_hooks'

export const hardeningStages = [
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
    name: 'Release smoke',
    command: 'pnpm',
    args: ['exec', 'playwright', 'test', 'e2e/v9-rc-ga-hardening.spec.ts', '--project=chromium', '--reporter=line'],
  },
  {
    name: 'Production audit',
    command: 'pnpm',
    args: ['audit', '--prod', '--registry=https://registry.npmjs.org/'],
  },
  {
    name: 'Release evidence checklist',
    command: 'node',
    args: ['scripts/verify-v9-rc-ga-hardening-evidence.mjs'],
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

export function selectHardeningStages({ allowDirty = false, stages = hardeningStages } = {}) {
  if (allowDirty) {
    return stages.filter((stage) => stage.name !== 'Workspace clean check')
  }
  return stages
}

export function runHardeningStages({
  allowDirty = false,
  stages = hardeningStages,
  runStage = defaultRunStage,
  log = console.log,
} = {}) {
  const selectedStages = selectHardeningStages({ allowDirty, stages })
  log('V9 RC / GA hardening gate')
  log('This gate validates the release-control lane only.')
  log('RC tag creation, observation, and GA sign-off remain out of scope.')
  if (allowDirty) {
    log('Workspace clean check is skipped for in-flight implementation validation.')
  }

  for (const stage of selectedStages) {
    runStage(stage)
  }

  log('\nV9 RC / GA hardening gate complete.')
}

export function defaultRunStage(stage) {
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

export function resolveCommand(command, args) {
  if (command !== 'pnpm') {
    return [command, args]
  }
  return ['corepack', ['pnpm', ...args]]
}

export function isMainModule() {
  if (!process.argv[1]) {
    return false
  }
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
}
