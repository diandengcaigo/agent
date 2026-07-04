import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { DurableWorkflowInstanceRow } from '@/db/schema'
import { newId } from '@/server/ids'

export type DurableWorkflowStatus = DurableWorkflowInstanceRow['status']

export class DurableWorkflowServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'WORKFLOW_NOT_FOUND'
      | 'WORKFLOW_CONFLICT'
      | 'WORKFLOW_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'DurableWorkflowServiceError'
  }
}

export interface CreateDurableWorkflowInput {
  runId: string
  workflowName: string
  leaseOwner?: string | null
  leaseMs?: number
}

export interface HeartbeatDurableWorkflowInput {
  heartbeatAt?: number
  leaseMs?: number
  signal?: string | null
}

export interface DurableWorkflowRecoverySummary {
  total: number
  stale: number
  recovered: number
  failed: number
}

export interface DurableWorkflowSnapshot {
  conversationId: string
  generatedAt: number
  staleAfterMs: number
  total: number
  statusCounts: {
    queued: number
    running: number
    waiting: number
    complete: number
    failed: number
    aborted: number
    recovered: number
  }
  staleWorkflowIds: string[]
  leaseExpiringSoonWorkflowIds: string[]
  recoverableWorkflowIds: string[]
  nextStep: string
  workflows: DurableWorkflowInstanceRow[]
}

export async function getDurableWorkflowByRunId(runId: string): Promise<DurableWorkflowInstanceRow | null> {
  return (
    (await db.query.durableWorkflowInstances.findFirst({
      where: eq(schema.durableWorkflowInstances.runId, runId),
    })) ?? null
  )
}

export async function listDurableWorkflows(conversationId: string): Promise<DurableWorkflowInstanceRow[]> {
  return db.query.durableWorkflowInstances.findMany({
    where: eq(schema.durableWorkflowInstances.conversationId, conversationId),
    orderBy: [desc(schema.durableWorkflowInstances.createdAt)],
  })
}

export async function getDurableWorkflowSnapshot(
  conversationId: string,
  staleAfterMs: number = 5 * 60_000,
): Promise<DurableWorkflowSnapshot> {
  const workflows = await listDurableWorkflows(conversationId)
  return buildDurableWorkflowSnapshot(conversationId, workflows, staleAfterMs)
}

export async function createDurableWorkflow(
  conversationId: string,
  input: CreateDurableWorkflowInput,
): Promise<DurableWorkflowInstanceRow> {
  const now = Date.now()
  const leaseExpiresAt = input.leaseMs ? now + input.leaseMs : null
  const id = newId('dwf')

  return db.transaction((tx) => {
    const conversation = tx.select().from(schema.conversations).where(eq(schema.conversations.id, conversationId)).get()
    if (!conversation) {
      throw new DurableWorkflowServiceError(`Conversation not found: ${conversationId}`, 'WORKFLOW_NOT_FOUND')
    }
    const run = tx.select().from(schema.agentRuns).where(eq(schema.agentRuns.id, input.runId)).get()
    if (!run || run.conversationId !== conversationId) {
      throw new DurableWorkflowServiceError(`Run not found: ${input.runId}`, 'WORKFLOW_NOT_FOUND')
    }

    tx.insert(schema.durableWorkflowInstances)
      .values({
        id,
        conversationId,
        runId: input.runId,
        workflowName: normalizeRequired(input.workflowName, 'workflowName'),
        status: 'queued',
        leaseOwner: normalizeOptionalString(input.leaseOwner),
        leaseExpiresAt,
        heartbeatAt: now,
        recoveryCursor: 0,
        lastSignal: null,
        error: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
        finishedAt: null,
      })
      .run()

    return tx.select().from(schema.durableWorkflowInstances).where(eq(schema.durableWorkflowInstances.id, id)).get() as DurableWorkflowInstanceRow
  })
}

export async function heartbeatDurableWorkflow(
  workflowId: string,
  input: HeartbeatDurableWorkflowInput = {},
): Promise<DurableWorkflowInstanceRow> {
  const current = await requireWorkflow(workflowId)
  const now = input.heartbeatAt ?? Date.now()
  const leaseExpiresAt = input.leaseMs ? now + input.leaseMs : current.leaseExpiresAt

  await db
    .update(schema.durableWorkflowInstances)
    .set({
      status: current.status === 'queued' ? 'running' : current.status,
      heartbeatAt: now,
      leaseExpiresAt,
      lastSignal: input.signal ?? current.lastSignal,
      version: current.version + 1,
      updatedAt: now,
    })
    .where(eq(schema.durableWorkflowInstances.id, workflowId))

  return requireWorkflow(workflowId)
}

export async function completeDurableWorkflow(
  workflowId: string,
  status: 'complete' | 'failed' | 'aborted' = 'complete',
  error?: string | null,
): Promise<DurableWorkflowInstanceRow> {
  const now = Date.now()
  const current = await requireWorkflow(workflowId)
  await db
    .update(schema.durableWorkflowInstances)
    .set({
      status,
      error: error ?? null,
      leaseOwner: null,
      leaseExpiresAt: null,
      finishedAt: now,
      version: current.version + 1,
      updatedAt: now,
    })
    .where(eq(schema.durableWorkflowInstances.id, workflowId))
  return requireWorkflow(workflowId)
}

export async function completeDurableWorkflowByRunId(
  runId: string,
  status: 'complete' | 'failed' | 'aborted' = 'complete',
  error?: string | null,
): Promise<DurableWorkflowInstanceRow | null> {
  const workflow = await getDurableWorkflowByRunId(runId)
  if (!workflow) return null
  return completeDurableWorkflow(workflow.id, status, error)
}

export async function recoverStaleDurableWorkflows(conversationId: string, staleAfterMs: number): Promise<DurableWorkflowRecoverySummary> {
  const now = Date.now()
  const staleThreshold = now - staleAfterMs
  const stale = await db.query.durableWorkflowInstances.findMany({
    where: eq(schema.durableWorkflowInstances.conversationId, conversationId),
  })
  const staleRows = stale.filter(
    (row) => row.status === 'running' && ((row.heartbeatAt ?? row.updatedAt) <= staleThreshold || (row.leaseExpiresAt ?? 0) <= now),
  )

  for (const row of staleRows) {
    await db
      .update(schema.durableWorkflowInstances)
      .set({
        status: 'recovered',
        recoveryCursor: row.recoveryCursor + 1,
        leaseOwner: null,
        leaseExpiresAt: null,
        lastSignal: 'recovered',
        finishedAt: now,
        version: row.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.durableWorkflowInstances.id, row.id))
  }

  const failedRows = staleRows.filter((row) => (row.heartbeatAt ?? row.updatedAt) <= staleThreshold)
  return {
    total: stale.length,
    stale: staleRows.length,
    recovered: staleRows.length,
    failed: failedRows.length,
  }
}

export function buildDurableWorkflowSnapshot(
  conversationId: string,
  workflows: DurableWorkflowInstanceRow[],
  staleAfterMs: number,
): DurableWorkflowSnapshot {
  const now = Date.now()
  const staleThreshold = now - staleAfterMs
  const leaseExpiringSoonThreshold = now + 2 * 60_000
  const statusCounts: DurableWorkflowSnapshot['statusCounts'] = {
    queued: 0,
    running: 0,
    waiting: 0,
    complete: 0,
    failed: 0,
    aborted: 0,
    recovered: 0,
  }
  const staleWorkflowIds: string[] = []
  const leaseExpiringSoonWorkflowIds: string[] = []
  const recoverableWorkflowIds: string[] = []

  for (const workflow of workflows) {
    statusCounts[workflow.status] += 1
    const heartbeatAt = workflow.heartbeatAt ?? workflow.updatedAt
    const leaseExpiresAt = workflow.leaseExpiresAt
    const isStale =
      workflow.status === 'running' &&
      ((heartbeatAt ?? 0) <= staleThreshold || (leaseExpiresAt !== null && leaseExpiresAt <= now))
    const isLeaseExpiringSoon =
      leaseExpiresAt !== null && leaseExpiresAt > now && leaseExpiresAt <= leaseExpiringSoonThreshold

    if (isStale) {
      staleWorkflowIds.push(workflow.id)
      recoverableWorkflowIds.push(workflow.id)
    }
    if (isLeaseExpiringSoon && workflow.status !== 'complete' && workflow.status !== 'failed' && workflow.status !== 'aborted') {
      leaseExpiringSoonWorkflowIds.push(workflow.id)
    }
  }

  const nextStep =
    staleWorkflowIds.length > 0
      ? `Recover ${staleWorkflowIds.length} stale workflow(s) before continuing.`
      : leaseExpiringSoonWorkflowIds.length > 0
        ? `Renew or heartbeat ${leaseExpiringSoonWorkflowIds.length} workflow(s) before the lease expires.`
        : workflows.length === 0
          ? 'Create a durable workflow for the active conversation when long-running work starts.'
          : 'Durable workflow state is stable. Keep heartbeats fresh and complete finished runs.'

  return {
    conversationId,
    generatedAt: now,
    staleAfterMs,
    total: workflows.length,
    statusCounts,
    staleWorkflowIds,
    leaseExpiringSoonWorkflowIds,
    recoverableWorkflowIds,
    nextStep,
    workflows,
  }
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new DurableWorkflowServiceError(`WORKFLOW_INVALID_INPUT: ${field} is required`, 'WORKFLOW_INVALID_INPUT')
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

async function requireWorkflow(workflowId: string): Promise<DurableWorkflowInstanceRow> {
  const workflow = await db.query.durableWorkflowInstances.findFirst({
    where: eq(schema.durableWorkflowInstances.id, workflowId),
  })
  if (!workflow) throw new DurableWorkflowServiceError(`Workflow not found: ${workflowId}`, 'WORKFLOW_NOT_FOUND')
  return workflow
}
