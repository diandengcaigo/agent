import { count, inArray } from 'drizzle-orm'
import { existsSync } from 'node:fs'
import path from 'node:path'

import { db, schema } from '@/db/client'

export type LongHorizonStopState = 'READY_TO_STOP' | 'NEEDS_CLEANUP' | 'ACTIVE_WORK'

export interface LongHorizonOpsSummary {
  stopState: LongHorizonStopState
  readyToStop: boolean
  activeRuns: number
  activeWorkflows: number
  pendingHandoffs: number
  recoverableSideEffects: number
  preparedWorkflowMigrations: number
  documentedRunbooks: boolean
  supportPackReady: boolean
  cleanupRunbookReady: boolean
  blockers: string[]
  cleanupTargets: string[]
  evidence: string[]
}

const ACTIVE_RUN_STATUSES = ['queued', 'running'] as const
const ACTIVE_WORKFLOW_STATUSES = ['queued', 'running', 'waiting'] as const
const PENDING_HANDOFF_STATUSES = ['pending'] as const
const PENDING_SIDE_EFFECT_STATES = ['pending', 'failed', 'applied'] as const
const RECOVERABLE_SIDE_EFFECT_STATES = ['pending', 'failed'] as const
const PREPARED_WORKFLOW_MIGRATION_STATUSES = ['prepared'] as const

export async function getLongHorizonOpsSummary(): Promise<LongHorizonOpsSummary> {
  const [activeRuns, activeWorkflows, pendingHandoffs, recoverableSideEffects, preparedWorkflowMigrations] =
    await Promise.all([
      countAgentRuns(ACTIVE_RUN_STATUSES),
      countDurableWorkflows(ACTIVE_WORKFLOW_STATUSES),
      countPendingHandoffs(PENDING_HANDOFF_STATUSES),
      countSideEffectRecoverables(RECOVERABLE_SIDE_EFFECT_STATES),
      countWorkflowMigrations(PREPARED_WORKFLOW_MIGRATION_STATUSES),
    ])

  const documentedRunbooks = [
    'docs/runbooks/index.md',
    'docs/runbooks/local-dev-server.md',
    'docs/runbooks/real-agent-smoke.md',
    'docs/runbooks/paac-validation-cleanup.md',
    'docs/runbooks/paac-release-gate.md',
    'docs/runbooks/paac-support-handover.md',
  ].every((file) => existsSync(abs(file)))

  const supportPackReady = [
    'docs/paac-support-pack.md',
    'docs/paac-boundary-lock.md',
    'docs/paac-raci.md',
  ].every((file) => existsSync(abs(file)))

  const cleanupRunbookReady = existsSync(abs('docs/runbooks/paac-validation-cleanup.md'))
  const cleanupTargets: string[] = []
  const blockers: string[] = []

  if (activeRuns > 0) {
    blockers.push(`${activeRuns} active run(s) still in flight`)
    cleanupTargets.push('drain active runs')
  }
  if (activeWorkflows > 0) {
    blockers.push(`${activeWorkflows} active durable workflow(s) still in flight`)
    cleanupTargets.push('recover or complete durable workflows')
  }
  if (pendingHandoffs > 0) {
    blockers.push(`${pendingHandoffs} pending handoff(s) still waiting for resolution`)
    cleanupTargets.push('resolve pending handoffs')
  }
  if (recoverableSideEffects > 0) {
    blockers.push(`${recoverableSideEffects} recoverable side effect(s) still need attention`)
    cleanupTargets.push('compensate recoverable side effects')
  }
  if (preparedWorkflowMigrations > 0) {
    blockers.push(`${preparedWorkflowMigrations} prepared workflow migration(s) are still pending application`)
    cleanupTargets.push('apply or roll back prepared workflow migrations')
  }
  if (!documentedRunbooks) {
    blockers.push('core runbooks are incomplete')
    cleanupTargets.push('complete runbook index and recovery docs')
  }
  if (!supportPackReady) {
    blockers.push('support pack baseline is incomplete')
    cleanupTargets.push('complete support pack and boundary docs')
  }
  if (!cleanupRunbookReady) {
    blockers.push('validation cleanup runbook is missing')
    cleanupTargets.push('restore cleanup runbook')
  }

  const readyToStop = blockers.length === 0
  const stopState: LongHorizonStopState = readyToStop
    ? 'READY_TO_STOP'
    : cleanupTargets.length > 0
      ? 'NEEDS_CLEANUP'
      : 'ACTIVE_WORK'

  return {
    stopState,
    readyToStop,
    activeRuns,
    activeWorkflows,
    pendingHandoffs,
    recoverableSideEffects,
    preparedWorkflowMigrations,
    documentedRunbooks,
    supportPackReady,
    cleanupRunbookReady,
    blockers,
    cleanupTargets: uniqueStrings(cleanupTargets),
    evidence: [
      'src/server/agent-runner.ts',
      'src/server/durable-workflow-service.ts',
      'src/server/pending-handoff-service.ts',
      'src/server/side-effect-ledger-service.ts',
      'src/server/workflow-migration-service.ts',
      'docs/runbooks/index.md',
      'docs/runbooks/paac-validation-cleanup.md',
      'docs/paac-support-pack.md',
    ],
  }
}

async function countAgentRuns(statuses: readonly string[]): Promise<number> {
  if (statuses.length === 0) return 0
  const rows = await db
    .select({ count: count() })
    .from(schema.agentRuns)
    .where(inArray(schema.agentRuns.status, statuses as Array<typeof schema.agentRuns.status.enumValues[number]>))
    .all()
  return Number(rows[0]?.count ?? 0)
}

async function countDurableWorkflows(statuses: readonly string[]): Promise<number> {
  if (statuses.length === 0) return 0
  const rows = await db
    .select({ count: count() })
    .from(schema.durableWorkflowInstances)
    .where(
      inArray(
        schema.durableWorkflowInstances.status,
        statuses as Array<typeof schema.durableWorkflowInstances.status.enumValues[number]>,
      ),
    )
    .all()
  return Number(rows[0]?.count ?? 0)
}

async function countPendingHandoffs(statuses: readonly string[]): Promise<number> {
  if (statuses.length === 0) return 0
  const rows = await db
    .select({ count: count() })
    .from(schema.pendingHandoffs)
    .where(inArray(schema.pendingHandoffs.status, statuses as Array<typeof schema.pendingHandoffs.status.enumValues[number]>))
    .all()
  return Number(rows[0]?.count ?? 0)
}

async function countSideEffectRecoverables(statuses: readonly string[]): Promise<number> {
  if (statuses.length === 0) return 0
  const rows = await db
    .select({ count: count() })
    .from(schema.sideEffectLedgerEntries)
    .where(
      inArray(
        schema.sideEffectLedgerEntries.state,
        statuses as Array<typeof schema.sideEffectLedgerEntries.state.enumValues[number]>,
      ),
    )
    .all()
  return Number(rows[0]?.count ?? 0)
}

async function countWorkflowMigrations(statuses: readonly string[]): Promise<number> {
  if (statuses.length === 0) return 0
  const rows = await db
    .select({ count: count() })
    .from(schema.workflowMigrations)
    .where(
      inArray(
        schema.workflowMigrations.status,
        statuses as Array<typeof schema.workflowMigrations.status.enumValues[number]>,
      ),
    )
    .all()
  return Number(rows[0]?.count ?? 0)
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
}

function abs(relPath: string): string {
  return path.join(process.cwd(), relPath)
}
