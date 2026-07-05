import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export type ChaosSuiteStatus = 'pass' | 'warn' | 'fail' | 'n/a'

export interface ChaosSuiteCheck {
  id: string
  title: string
  target: string
  status: ChaosSuiteStatus
  current: string
  evidence: string[]
}

export interface ChaosSuiteScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

export interface ChaosSuiteSummary {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ChaosSuiteCheck[]
  scenarios: ChaosSuiteScenario[]
  evidence: string[]
}

interface ChaosSnapshot {
  abortRoute: boolean
  abortPropagation: boolean
  timeoutHandling: boolean
  pendingCleanup: boolean
  recoveryRunbooks: boolean
  cleanupRunbooks: boolean
  retryLoops: boolean
}

const SOURCE_FILES = {
  abortRoute: 'src/app/api/runs/[id]/abort/route.ts',
  agentRunner: 'src/server/agent-runner.ts',
  bashTool: 'src/server/tools/bash.ts',
  fdsSim: 'src/server/tools/fds-sim.ts',
  pendingWrites: 'src/server/pending-writes.ts',
  pendingMcpApprovals: 'src/server/pending-mcp-tool-approvals.ts',
  validationCleanupRunbook: 'docs/runbooks/paac-validation-cleanup.md',
  releaseGateRunbook: 'docs/runbooks/paac-release-gate.md',
  realAgentSmokeRunbook: 'docs/runbooks/real-agent-smoke.md',
}

export async function getChaosSuiteSummary(): Promise<ChaosSuiteSummary> {
  return summarizeChaosSuite(readChaosSnapshot())
}

export function summarizeChaosSuite(snapshot: ChaosSnapshot): ChaosSuiteSummary {
  const checks: ChaosSuiteCheck[] = [
    {
      id: 'abort-route',
      title: 'Abort route exists',
      target: 'Run abort entrypoint is exposed',
      status: snapshot.abortRoute ? 'pass' : 'fail',
      current: snapshot.abortRoute ? 'POST /api/runs/[id]/abort is present' : 'Abort route missing',
      evidence: ['src/app/api/runs/[id]/abort/route.ts'],
    },
    {
      id: 'abort-propagation',
      title: 'Abort propagation',
      target: 'Agent runner and pending queues honor abort',
      status: snapshot.abortPropagation ? 'pass' : 'fail',
      current: snapshot.abortPropagation ? 'Runner and pending stores cancel on abort' : 'Abort propagation incomplete',
      evidence: [
        'src/server/agent-runner.ts',
        'src/server/pending-writes.ts',
        'src/server/pending-mcp-tool-approvals.ts',
      ],
    },
    {
      id: 'timeout-handling',
      title: 'Timeout handling',
      target: 'Long-running commands clamp and stop cleanly',
      status: snapshot.timeoutHandling ? 'pass' : 'fail',
      current: snapshot.timeoutHandling ? 'Bash/FDS timeout guards present' : 'Timeout coverage incomplete',
      evidence: ['src/server/tools/bash.ts', 'src/server/tools/fds-sim.ts'],
    },
    {
      id: 'cleanup-runbooks',
      title: 'Cleanup and recovery runbooks',
      target: 'Cleanup and release recovery steps are documented',
      status: snapshot.cleanupRunbooks && snapshot.pendingCleanup ? 'pass' : 'fail',
      current: snapshot.cleanupRunbooks && snapshot.pendingCleanup
        ? 'Validation cleanup and release gate runbooks exist'
        : 'Recovery runbooks missing',
      evidence: [
        'docs/runbooks/paac-validation-cleanup.md',
        'docs/runbooks/paac-release-gate.md',
        'docs/runbooks/real-agent-smoke.md',
      ],
    },
    {
      id: 'retry-loops',
      title: 'Retry and recovery loops',
      target: 'Retry / recovery paths remain explicit',
      status: snapshot.retryLoops ? 'pass' : 'warn',
      current: snapshot.retryLoops
        ? 'Retry and recovery logic is visible in runner and tools'
        : 'Retry coverage is still partial',
      evidence: ['src/server/agent-runner-execution.ts', 'src/server/tools/fds-sim.ts'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    scenarios: [
      {
        id: 'abort-cascade',
        title: 'Abort cascade',
        description: 'Start a run and abort it while tools or child tasks are still active.',
        expectedShape: 'run ends aborted, pending approvals clear, and no orphaned work remains.',
      },
      {
        id: 'timeout-shutdown',
        title: 'Timeout shutdown',
        description: 'Run a long shell command or simulation that hits the configured timeout.',
        expectedShape: 'process tree is stopped and the tool result records timeout evidence.',
      },
      {
        id: 'cleanup-replay',
        title: 'Cleanup replay',
        description: 'Replay validation cleanup after aborts, smoke runs, or stale validation artifacts.',
        expectedShape: 'cleanup removes only validation residue and leaves workspace data intact.',
      },
      {
        id: 'recovery-gate',
        title: 'Recovery gate',
        description: 'Re-run release gate and smoke documentation checks after a simulated failure.',
        expectedShape: 'release gate evidence remains recoverable after failure and retry.',
      },
    ],
    evidence: [
      'src/app/api/runs/[id]/abort/route.ts',
      'src/server/agent-runner.ts',
      'src/server/tools/bash.ts',
      'src/server/tools/fds-sim.ts',
      'src/server/pending-writes.ts',
      'src/server/pending-mcp-tool-approvals.ts',
      'docs/runbooks/paac-validation-cleanup.md',
      'docs/runbooks/paac-release-gate.md',
    ],
  }
}

function readChaosSnapshot(): ChaosSnapshot {
  const abortRoute = existsSync(abs(SOURCE_FILES.abortRoute))
  const agentRunner = readText(SOURCE_FILES.agentRunner)
  const bashTool = readText(SOURCE_FILES.bashTool)
  const fdsSim = readText(SOURCE_FILES.fdsSim)
  const pendingWrites = readText(SOURCE_FILES.pendingWrites)
  const pendingMcpApprovals = readText(SOURCE_FILES.pendingMcpApprovals)
  const validationCleanupRunbook = existsSync(abs(SOURCE_FILES.validationCleanupRunbook))
  const releaseGateRunbook = existsSync(abs(SOURCE_FILES.releaseGateRunbook))
  const realAgentSmokeRunbook = existsSync(abs(SOURCE_FILES.realAgentSmokeRunbook))

  return {
    abortRoute,
    abortPropagation:
      includesAny(agentRunner, ['abort(runId: string): boolean', 'signal.aborted', "finalize(runId, args, 'aborted'"]) &&
      includesAny(pendingWrites, ['Run abort', 'cancel(id: string)', 'finalize(id, false)']) &&
      includesAny(pendingMcpApprovals, ['waitForApproval', 'abortSignal', 'cancel(pending.id)']),
    timeoutHandling:
      includesAny(bashTool, ['timeoutMs', 'abortSignal', 'killProcessTree']) &&
      includesAny(fdsSim, ['timeoutMs', 'abortSignal', 'timed out', 'SIGKILL']),
    pendingCleanup:
      includesAny(pendingWrites, ['Run abort path', 'cancel(id: string)', 'finalize(id, false)']) &&
      includesAny(pendingMcpApprovals, ['run abort', 'cancel(pending.id)', 'resolved']),
    recoveryRunbooks: validationCleanupRunbook && releaseGateRunbook && realAgentSmokeRunbook,
    cleanupRunbooks: validationCleanupRunbook && releaseGateRunbook && realAgentSmokeRunbook,
    retryLoops: includesAny(agentRunner, ['retry', 'recovery']) || includesAny(fdsSim, ['runAsync', 'check_status']),
  }
}

function readText(relPath: string): string {
  try {
    return readFileSync(abs(relPath), 'utf8')
  } catch {
    return ''
  }
}

function abs(relPath: string): string {
  return join(process.cwd(), relPath)
}

function includesAny(text: string, snippets: string[]): boolean {
  return snippets.some((snippet) => text.includes(snippet))
}
