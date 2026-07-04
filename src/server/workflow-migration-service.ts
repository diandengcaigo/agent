import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import type { SideEffectLedgerEntryRow, WorkflowMigrationRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { getDurableWorkflowByRunId } from '@/server/durable-workflow-service'
import { summarizeSideEffects } from '@/server/side-effect-ledger-service'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type WorkflowMigrationStatus = WorkflowMigrationRow['status']
export type WorkflowMigrationStrategy = WorkflowMigrationRow['strategy']

export class WorkflowMigrationServiceError extends AppError {
  constructor(
    message: string,
    public readonly code:
      | 'WORKFLOW_MIGRATION_NOT_FOUND'
      | 'WORKFLOW_MIGRATION_INVALID_INPUT'
      | 'WORKFLOW_MIGRATION_CONFLICT'
      | 'WORKFLOW_MIGRATION_SOURCE_MISSING'
      | 'WORKFLOW_MIGRATION_TARGET_MISSING',
    status: number,
  ) {
    super(message, code, status)
    this.name = 'WorkflowMigrationServiceError'
  }
}

function notFound(message: string): never {
  throw new WorkflowMigrationServiceError(message, 'WORKFLOW_MIGRATION_NOT_FOUND', 404)
}

function invalidInput(message: string): never {
  throw new WorkflowMigrationServiceError(message, 'WORKFLOW_MIGRATION_INVALID_INPUT', 400)
}

function conflict(message: string): never {
  throw new WorkflowMigrationServiceError(message, 'WORKFLOW_MIGRATION_CONFLICT', 409)
}

function sourceMissing(message: string): never {
  throw new WorkflowMigrationServiceError(message, 'WORKFLOW_MIGRATION_SOURCE_MISSING', 404)
}

function targetMissing(message: string): never {
  throw new WorkflowMigrationServiceError(message, 'WORKFLOW_MIGRATION_TARGET_MISSING', 404)
}

export interface PrepareWorkflowMigrationInput {
  conversationId: string
  sourceRunId: string
  targetWorkflowName: string
  targetAgentId?: string | null
  strategy?: WorkflowMigrationStrategy
  reason: string
}

export interface ApplyWorkflowMigrationInput {
  targetRunId: string
  leaseOwner?: string | null
}

export async function listWorkflowMigrations(conversationId: string): Promise<WorkflowMigrationRow[]> {
  return db.query.workflowMigrations.findMany({
    where: eq(schema.workflowMigrations.conversationId, conversationId),
    orderBy: [desc(schema.workflowMigrations.createdAt)],
  })
}

export async function getWorkflowMigrationById(id: string): Promise<WorkflowMigrationRow | null> {
  return (await db.query.workflowMigrations.findFirst({ where: eq(schema.workflowMigrations.id, id) })) ?? null
}

export async function prepareWorkflowMigration(
  input: PrepareWorkflowMigrationInput,
): Promise<WorkflowMigrationRow> {
  const normalized = normalizePrepareInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const sourceWorkflow = tx
      .select()
      .from(schema.durableWorkflowInstances)
      .where(eq(schema.durableWorkflowInstances.runId, normalized.sourceRunId))
      .get()
    if (!sourceWorkflow || sourceWorkflow.conversationId !== normalized.conversationId) {
      sourceMissing(`Source workflow not found for run: ${normalized.sourceRunId}`)
    }

    const sourceRun = tx
      .select()
      .from(schema.agentRuns)
      .where(eq(schema.agentRuns.id, normalized.sourceRunId))
      .get()
    if (!sourceRun || sourceRun.conversationId !== normalized.conversationId) {
      sourceMissing(`Source run not found: ${normalized.sourceRunId}`)
    }

    const sideEffects = tx
      .select()
      .from(schema.sideEffectLedgerEntries)
      .where(eq(schema.sideEffectLedgerEntries.runId, normalized.sourceRunId))
      .orderBy(desc(schema.sideEffectLedgerEntries.createdAt))
      .all()

    const bundle = buildStateTransferBundle({
      sourceWorkflow,
      sourceRun,
      sideEffects,
      recoverableSideEffects: sideEffects.filter((entry) => entry.state === 'pending' || entry.state === 'applied'),
      reason: normalized.reason,
      strategy: normalized.strategy,
      targetWorkflowName: normalized.targetWorkflowName,
      targetAgentId: normalized.targetAgentId,
    })

    const id = newId('wfm')
    tx
      .insert(schema.workflowMigrations)
      .values({
        id,
        conversationId: normalized.conversationId,
        sourceRunId: normalized.sourceRunId,
        sourceWorkflowId: sourceWorkflow.id,
        targetWorkflowName: normalized.targetWorkflowName,
        targetAgentId: normalized.targetAgentId,
        strategy: normalized.strategy,
        status: 'prepared',
        stateTransferBundle: bundle,
        reason: normalized.reason,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    const inserted = tx
      .select()
      .from(schema.workflowMigrations)
      .where(eq(schema.workflowMigrations.id, id))
      .get()
    if (!inserted) {
      invalidInput('Workflow migration insert returned no row')
    }
    return inserted
  })
}

export async function applyWorkflowMigration(
  migrationId: string,
  input: ApplyWorkflowMigrationInput,
): Promise<{
  migration: WorkflowMigrationRow
  targetWorkflowId: string
  targetWorkflow: Awaited<ReturnType<typeof getDurableWorkflowByRunId>>
}> {
  const current = await requireWorkflowMigration(migrationId)
  if (current.status !== 'prepared') {
    conflict('Workflow migration is not prepared')
  }

  const targetRunId = normalizeRequired(input.targetRunId, 'targetRunId')
  const targetRun = await db.query.agentRuns.findFirst({
    where: eq(schema.agentRuns.id, targetRunId),
  })
  if (!targetRun || targetRun.conversationId !== current.conversationId) {
    targetMissing(`Target run not found: ${targetRunId}`)
  }

  const existingTargetWorkflow = await getDurableWorkflowByRunId(targetRunId)
  const now = Date.now()
  const sourceWorkflow = current.sourceWorkflowId
    ? await db.query.durableWorkflowInstances.findFirst({
        where: eq(schema.durableWorkflowInstances.id, current.sourceWorkflowId),
      })
    : await getDurableWorkflowByRunId(current.sourceRunId)

  if (!sourceWorkflow) {
    sourceMissing(`Source workflow not found for migration: ${migrationId}`)
  }

  const targetWorkflow =
    existingTargetWorkflow ??
    db.transaction((tx) => {
      const id = newId('dwf')
      tx
        .insert(schema.durableWorkflowInstances)
        .values({
          id,
          conversationId: current.conversationId,
          runId: targetRunId,
          workflowName: current.targetWorkflowName,
          status: 'queued',
          leaseOwner: normalizeOptionalString(input.leaseOwner),
          leaseExpiresAt: null,
          heartbeatAt: now,
          recoveryCursor: 0,
          lastSignal: 'hot_swap_started',
          error: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
          finishedAt: null,
        })
        .run()
      return tx
        .select()
        .from(schema.durableWorkflowInstances)
        .where(eq(schema.durableWorkflowInstances.id, id))
        .get()
    })

  await db.transaction((tx) => {
    tx
      .update(schema.durableWorkflowInstances)
      .set({
        status: 'recovered',
        leaseOwner: null,
        leaseExpiresAt: null,
        recoveryCursor: sourceWorkflow.recoveryCursor + 1,
        lastSignal: `migrated:${targetRunId}`,
        error: `Migrated to run ${targetRunId}`,
        finishedAt: now,
        version: sourceWorkflow.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.durableWorkflowInstances.id, sourceWorkflow.id))
      .run()

    tx
      .update(schema.workflowMigrations)
      .set({
        targetRunId,
        status: 'applied',
        appliedAt: now,
        finishedAt: now,
        updatedAt: now,
        version: current.version + 1,
      })
      .where(
        and(
          eq(schema.workflowMigrations.id, current.id),
          eq(schema.workflowMigrations.version, current.version),
        ),
      )
      .run()
  })

  const migration = await requireWorkflowMigration(migrationId)
  return {
    migration,
    targetWorkflowId: targetWorkflow?.id ?? existingTargetWorkflow?.id ?? '',
    targetWorkflow: (await getDurableWorkflowByRunId(targetRunId)) ?? null,
  }
}

export async function rollbackWorkflowMigration(
  migrationId: string,
  reason: string,
): Promise<WorkflowMigrationRow> {
  const current = await requireWorkflowMigration(migrationId)
  if (current.status !== 'applied' && current.status !== 'prepared') {
    conflict('Workflow migration cannot be rolled back')
  }
  const now = Date.now()
  await db
    .update(schema.workflowMigrations)
    .set({
      status: 'rolled_back',
      error: reason,
      finishedAt: now,
      updatedAt: now,
      version: current.version + 1,
    })
    .where(eq(schema.workflowMigrations.id, current.id))
  return requireWorkflowMigration(migrationId)
}

function buildStateTransferBundle(args: {
  sourceWorkflow: NonNullable<Awaited<ReturnType<typeof getDurableWorkflowByRunId>>>
  sourceRun: { id: string; agentId: string; status: string; parentRunId: string | null }
  sideEffects: SideEffectLedgerEntryRow[]
  recoverableSideEffects: Array<{ id: string }>
  reason: string
  strategy: WorkflowMigrationStrategy
  targetWorkflowName: string
  targetAgentId?: string | null
}): Record<string, unknown> {
  return {
    kind: 'workflow_migration_bundle',
    reason: args.reason,
    strategy: args.strategy,
    targetWorkflowName: args.targetWorkflowName,
    targetAgentId: args.targetAgentId ?? null,
    sourceWorkflow: {
      id: args.sourceWorkflow.id,
      runId: args.sourceWorkflow.runId,
      workflowName: args.sourceWorkflow.workflowName,
      status: args.sourceWorkflow.status,
      lastSignal: args.sourceWorkflow.lastSignal,
      recoveryCursor: args.sourceWorkflow.recoveryCursor,
      heartbeatAt: args.sourceWorkflow.heartbeatAt,
      leaseOwner: args.sourceWorkflow.leaseOwner,
      leaseExpiresAt: args.sourceWorkflow.leaseExpiresAt,
      version: args.sourceWorkflow.version,
    },
    sourceRun: {
      id: args.sourceRun.id,
      agentId: args.sourceRun.agentId,
      status: args.sourceRun.status,
      parentRunId: args.sourceRun.parentRunId,
    },
    sideEffectsSummary: summarizeSideEffects(args.sideEffects),
    recoverableSideEffects: args.recoverableSideEffects.map((entry) => entry.id),
    sideEffects: args.sideEffects.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      subject: entry.subject,
      state: entry.state,
      compensationKind: entry.compensationKind,
    })),
    generatedAt: Date.now(),
  }
}

function normalizePrepareInput(input: PrepareWorkflowMigrationInput) {
  return {
    conversationId: normalizeRequired(input.conversationId, 'conversationId'),
    sourceRunId: normalizeRequired(input.sourceRunId, 'sourceRunId'),
    targetWorkflowName: normalizeRequired(input.targetWorkflowName, 'targetWorkflowName'),
    targetAgentId: normalizeOptionalString(input.targetAgentId ?? null),
    strategy: input.strategy ?? 'hot_swap',
    reason: normalizeRequired(input.reason, 'reason'),
  }
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    invalidInput(`WORKFLOW_MIGRATION_INVALID_INPUT: ${field} is required`)
  }
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

async function requireWorkflowMigration(id: string): Promise<WorkflowMigrationRow> {
  const migration = await db.query.workflowMigrations.findFirst({ where: eq(schema.workflowMigrations.id, id) })
  if (!migration) {
    notFound(`Workflow migration not found: ${id}`)
  }
  return migration
}
