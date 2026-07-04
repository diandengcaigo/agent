import { and, eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'

import { db, schema } from '@/db/client'
import type * as dbSchema from '@/db/schema'
import { eventBus } from '@/server/event-bus'
import { buildDispatchKey, classifyHandoffRisk, type RiskClassifierOptions } from '@/server/handoff-risk'
import { newId } from '@/server/ids'
import { appendTaskEventInTransaction } from '@/server/task-event-service'
import type {
  AgentHandoffRequest,
  DispatchPlanItem,
  DispatchTaskState,
  HandoffDecision,
  PendingHandoff,
  TaskEvent,
} from '@/shared/types'

type DatabaseClient = BetterSQLite3Database<typeof dbSchema>
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
type PendingHandoffRow = dbSchema.PendingHandoffRow

export interface EventPublisher {
  publishPersistedHandoffResult: (result: PersistedHandoffResult) => void
}

export interface SchedulerQueue {
  enqueueQueuedDispatchTask: (dispatchTaskRowId: string) => void
}

export interface PendingHandoffServiceDeps {
  db: DatabaseClient
  eventPublisher: EventPublisher
  scheduler: SchedulerQueue
}

export interface PersistedHandoffResult {
  taskEvents: TaskEvent[]
  pendingHandoff?: PendingHandoff
  dispatchedTaskId?: string
  dispatchTaskRowId?: string
  dispatchKey?: string
  sourceFinalState: DispatchTaskState
}

export interface ApprovePendingHandoffArgs {
  conversationId: string
  pendingHandoffId: string
  expectedVersion: number
  resolvedToAgentId: string
  editedDraft: PendingHandoff['editableDraft']
  resolvedBy: 'user'
}

export interface RejectPendingHandoffArgs {
  conversationId: string
  pendingHandoffId: string
  expectedVersion: number
  resolvedBy: 'user'
  rejectionResolution: 'resume_source' | 'request_input' | 'cancel_source'
  reason?: string
}

export class PendingHandoffNotFoundError extends Error {}
export class PendingHandoffVersionConflictError extends Error {}
export class ConversationMismatchError extends Error {}
export class SourceDispatchTaskNotFoundError extends Error {}

export function buildPendingHandoffDraft(input: {
  suggestedToAgentId: string | null
  pending: string[]
  acceptanceCriteria: string[]
}): PendingHandoff['editableDraft'] {
  return {
    resolvedToAgentId: input.suggestedToAgentId,
    pending: input.pending,
    acceptanceCriteria: input.acceptanceCriteria,
    instructions: '',
  }
}

export function ensurePendingHandoffCanResolve(
  row: Pick<PendingHandoff, 'status' | 'version'>,
  expectedVersion: number,
): void {
  if (row.status !== 'pending') {
    throw new PendingHandoffVersionConflictError('Pending handoff is not pending')
  }
  if (row.version !== expectedVersion) {
    throw new PendingHandoffVersionConflictError('Pending handoff version mismatch')
  }
}

export function buildHandoffDispatchPlanItem(args: {
  originalRequest: AgentHandoffRequest
  editedDraft: PendingHandoff['editableDraft']
  resolvedToAgentId: string
  sourceTaskId: string
}): DispatchPlanItem {
  const sections = [
    args.editedDraft.instructions,
    `Objective: ${args.originalRequest.objective}`,
    `Source agent: ${args.originalRequest.fromAgentId}`,
    `Source task: ${args.sourceTaskId}`,
    formatSection('Completed', args.originalRequest.completed),
    formatSection('Pending', args.editedDraft.pending),
    formatSection('Relevant files', args.originalRequest.relevantFiles),
    formatSection('Changed files', args.originalRequest.changedFiles),
    formatSection('Artifacts', args.originalRequest.artifactIds),
    formatSection(
      'Evidence',
      args.originalRequest.evidence.map((item) => item.label),
    ),
    formatSection('Lineage', args.originalRequest.lineage),
  ].filter(Boolean)

  return {
    id: newId('task'),
    agentId: args.resolvedToAgentId,
    task: sections.join('\n\n'),
    acceptanceCriteria: args.editedDraft.acceptanceCriteria,
    targetPaths: uniqueStrings([...args.originalRequest.relevantFiles, ...args.originalRequest.changedFiles]),
    requiredEvidence: args.originalRequest.evidence.map((item) => item.label),
  }
}

export function createPendingHandoffService(deps: PendingHandoffServiceDeps) {
  return {
    approveAndDispatchPendingHandoff: (args: ApprovePendingHandoffArgs) =>
      approveAndDispatchPendingHandoffWithDeps(deps, args),
    rejectPendingHandoff: (args: RejectPendingHandoffArgs) => rejectPendingHandoffWithDeps(deps, args),
  }
}

export const pendingHandoffService = createPendingHandoffService({
  db,
  eventPublisher: { publishPersistedHandoffResult },
  scheduler: { enqueueQueuedDispatchTask: () => {} },
})

function publishPersistedHandoffResult(result: PersistedHandoffResult): void {
  for (const event of result.taskEvents) {
    eventBus.publish({
      type: 'task.event',
      conversationId: event.conversationId,
      timestamp: Date.now(),
      event,
    })
  }

  const pendingId = findResolvedPendingHandoffId(result.taskEvents)
  if (!pendingId) return

  eventBus.publish({
    type: 'handoff.resolved',
    conversationId: result.taskEvents[0].conversationId,
    timestamp: Date.now(),
    pendingId,
    status: result.dispatchedTaskId ? 'dispatched' : 'rejected',
    ...(result.dispatchedTaskId ? { dispatchedTaskId: result.dispatchedTaskId } : {}),
  })
}

function findResolvedPendingHandoffId(events: TaskEvent[]): string | null {
  for (const event of events) {
    if (
      (event.type === 'handoff_dispatched' || event.type === 'handoff_rejected') &&
      event.payload.pendingHandoffId
    ) {
      return event.payload.pendingHandoffId
    }
  }
  return null
}

export function createPendingHandoffInTransaction(args: {
  tx: Transaction
  sourceDispatchTaskRowId: string
  requestedEventId: string
  conversationId: string
  parentRunId: string
  request: AgentHandoffRequest
  decision: HandoffDecision
}): PersistedHandoffResult {
  if (args.decision.decision !== 'pending_approval') {
    throw new Error('Only pending approval decisions create pending handoff rows')
  }

  const now = Date.now()
  const row: PendingHandoff = {
    id: newId('phf'),
    conversationId: args.conversationId,
    parentRunId: args.parentRunId,
    sourceTaskId: args.request.sourceTaskId,
    fromAgentId: args.request.fromAgentId,
    suggestedToAgentId: args.request.suggestedToAgentId ?? null,
    resolvedToAgentId: null,
    originalRequest: args.request,
    editableDraft: buildPendingHandoffDraft({
      suggestedToAgentId: args.request.suggestedToAgentId ?? null,
      pending: args.request.pending,
      acceptanceCriteria: args.request.acceptanceCriteria,
    }),
    agentSuggestedRisk: args.request.agentSuggestedRisk,
    systemRiskLevel: args.decision.systemRiskLevel,
    systemRiskReasons: args.decision.systemRiskReasons,
    lineage: args.request.lineage,
    handoffDepth: args.request.handoffDepth,
    requestKey: args.request.requestKey,
    requestedEventId: args.requestedEventId,
    status: 'pending',
    version: 0,
    createdAt: now,
  }

  args.tx.insert(schema.pendingHandoffs).values(rowToPendingHandoffInsert(row)).run()
  const event = appendTaskEventInTransaction(args.tx, {
    dispatchTaskRowId: args.sourceDispatchTaskRowId,
    toState: 'waiting_approval',
    type: 'handoff_pending_approval',
    payload: { pendingHandoffId: row.id },
    actorType: 'orchestrator',
    causationId: args.requestedEventId,
    idempotencyKey: `${row.requestKey}:pending`,
  })
  args.tx
    .update(schema.pendingHandoffs)
    .set({ pendingApprovalEventId: event.id })
    .where(eq(schema.pendingHandoffs.id, row.id))
    .run()

  return {
    taskEvents: [event],
    pendingHandoff: { ...row, pendingApprovalEventId: event.id },
    sourceFinalState: 'waiting_approval',
  }
}

export function dispatchHandoffInTransaction(args: {
  tx: Transaction
  conversationId: string
  parentRunId: string
  sourceDispatchTaskRowId: string
  originalRequest: AgentHandoffRequest
  resolvedToAgentId: string
  editedDraft: PendingHandoff['editableDraft']
  pendingHandoffId?: string
  approvalCauseEventId: string
  decisionSource: 'policy' | 'user'
  actorId?: string
}): PersistedHandoffResult & { dispatchTaskRowId: string; dispatchKey: string } {
  const taskEvents: TaskEvent[] = []
  const dispatchKey = buildDispatchKey(args.originalRequest, {
    resolvedToAgentId: args.resolvedToAgentId,
    pending: args.editedDraft.pending,
    acceptanceCriteria: args.editedDraft.acceptanceCriteria,
  })
  const planItem = buildHandoffDispatchPlanItem({
    originalRequest: args.originalRequest,
    editedDraft: args.editedDraft,
    resolvedToAgentId: args.resolvedToAgentId,
    sourceTaskId: args.originalRequest.sourceTaskId,
  })
  const dispatchTaskRowId = newId('dtask')
  const now = Date.now()

  args.tx
    .insert(schema.dispatchTasks)
    .values({
      id: dispatchTaskRowId,
      conversationId: args.conversationId,
      parentRunId: args.parentRunId,
      taskId: planItem.id,
      agentId: args.resolvedToAgentId,
      planItem,
      currentState: 'queued',
      stateVersion: 0,
      lastEventSequence: 0,
      createdAt: now,
      updatedAt: now,
    })
    .run()

  const actorType = args.decisionSource === 'user' ? 'user' : 'orchestrator'
  const approvedEvent = appendTaskEventInTransaction(args.tx, {
    dispatchTaskRowId: args.sourceDispatchTaskRowId,
    type: 'handoff_approved',
    payload: {
      pendingHandoffId: args.pendingHandoffId,
      resolvedToAgentId: args.resolvedToAgentId,
      approvalSource: args.decisionSource,
    },
    actorType,
    actorId: args.actorId,
    causationId: args.approvalCauseEventId,
    idempotencyKey: `${dispatchKey}:approved`,
  })
  taskEvents.push(approvedEvent)

  const dispatchedEvent = appendTaskEventInTransaction(args.tx, {
    dispatchTaskRowId: args.sourceDispatchTaskRowId,
    toState: 'handed_off',
    type: 'handoff_dispatched',
    payload: { pendingHandoffId: args.pendingHandoffId, dispatchedTaskId: planItem.id },
    actorType,
    actorId: args.actorId,
    causationId: approvedEvent.id,
    idempotencyKey: `${dispatchKey}:dispatched`,
  })
  taskEvents.push(dispatchedEvent)

  taskEvents.push(
    appendTaskEventInTransaction(args.tx, {
      dispatchTaskRowId,
      type: 'task_created',
      payload: { task: planItem },
      actorType: 'orchestrator',
      causationId: dispatchedEvent.id,
      idempotencyKey: `${dispatchKey}:task_created`,
    }),
  )

  return {
    taskEvents,
    dispatchedTaskId: planItem.id,
    dispatchTaskRowId,
    dispatchKey,
    sourceFinalState: 'handed_off',
  }
}

async function approveAndDispatchPendingHandoffWithDeps(
  deps: PendingHandoffServiceDeps,
  args: ApprovePendingHandoffArgs,
): Promise<PersistedHandoffResult> {
  const result = deps.db.transaction((tx) => {
    const row = tx.select().from(schema.pendingHandoffs).where(eq(schema.pendingHandoffs.id, args.pendingHandoffId)).get()
    if (!row) throw new PendingHandoffNotFoundError(`Pending handoff not found: ${args.pendingHandoffId}`)
    if (row.conversationId !== args.conversationId) {
      throw new ConversationMismatchError('Pending handoff conversation mismatch')
    }
    ensurePendingHandoffCanResolve(row, args.expectedVersion)

    const sourceTask = tx
      .select()
      .from(schema.dispatchTasks)
      .where(and(eq(schema.dispatchTasks.parentRunId, row.parentRunId), eq(schema.dispatchTasks.taskId, row.sourceTaskId)))
      .get()
    if (!sourceTask) throw new SourceDispatchTaskNotFoundError(`Source dispatch task not found: ${row.sourceTaskId}`)

    const originalRequest: AgentHandoffRequest = {
      ...row.originalRequest,
      suggestedToAgentId: args.resolvedToAgentId,
      pending: args.editedDraft.pending,
      acceptanceCriteria: args.editedDraft.acceptanceCriteria,
    }
    const decision = classifyHandoffRisk(
      originalRequest,
      buildPersistedHandoffRiskContext(tx, {
        pendingHandoff: pendingHandoffFromRow(row),
        editedDraft: args.editedDraft,
        resolvedToAgentId: args.resolvedToAgentId,
      }),
    )
    const now = Date.now()
    const dispatched = dispatchHandoffInTransaction({
      tx,
      conversationId: row.conversationId,
      parentRunId: row.parentRunId,
      sourceDispatchTaskRowId: sourceTask.id,
      approvalCauseEventId: row.pendingApprovalEventId ?? row.requestedEventId,
      originalRequest,
      resolvedToAgentId: args.resolvedToAgentId,
      editedDraft: args.editedDraft,
      pendingHandoffId: row.id,
      decisionSource: 'user',
      actorId: args.resolvedBy,
    })

    const updateResult = tx
      .update(schema.pendingHandoffs)
      .set({
        status: 'dispatched',
        version: row.version + 1,
        resolvedBy: args.resolvedBy,
        resolvedToAgentId: args.resolvedToAgentId,
        editableDraft: args.editedDraft,
        systemRiskLevel: decision.systemRiskLevel,
        systemRiskReasons: decision.systemRiskReasons,
        dispatchKey: dispatched.dispatchKey,
        dispatchedTaskId: dispatched.dispatchedTaskId,
        dispatchAttemptedAt: now,
        resolvedAt: now,
      })
      .where(and(eq(schema.pendingHandoffs.id, row.id), eq(schema.pendingHandoffs.version, row.version)))
      .run()
    if (updateResult.changes !== 1) {
      throw new PendingHandoffVersionConflictError('Pending handoff CAS update failed')
    }

    return dispatched
  })

  deps.eventPublisher.publishPersistedHandoffResult(result)
  if (result.dispatchTaskRowId) deps.scheduler.enqueueQueuedDispatchTask(result.dispatchTaskRowId)
  return result
}

async function rejectPendingHandoffWithDeps(
  deps: PendingHandoffServiceDeps,
  args: RejectPendingHandoffArgs,
): Promise<PersistedHandoffResult> {
  const result = deps.db.transaction((tx) => {
    const row = tx.select().from(schema.pendingHandoffs).where(eq(schema.pendingHandoffs.id, args.pendingHandoffId)).get()
    if (!row) throw new PendingHandoffNotFoundError(`Pending handoff not found: ${args.pendingHandoffId}`)
    if (row.conversationId !== args.conversationId) {
      throw new ConversationMismatchError('Pending handoff conversation mismatch')
    }
    ensurePendingHandoffCanResolve(row, args.expectedVersion)

    const sourceTask = tx
      .select()
      .from(schema.dispatchTasks)
      .where(and(eq(schema.dispatchTasks.parentRunId, row.parentRunId), eq(schema.dispatchTasks.taskId, row.sourceTaskId)))
      .get()
    if (!sourceTask) throw new SourceDispatchTaskNotFoundError(`Source dispatch task not found: ${row.sourceTaskId}`)

    const nextState: DispatchTaskState =
      args.rejectionResolution === 'resume_source'
        ? 'assigned'
        : args.rejectionResolution === 'request_input'
          ? 'waiting_input'
          : 'cancelled'
    const now = Date.now()
    const updateResult = tx
      .update(schema.pendingHandoffs)
      .set({
        status: 'rejected',
        version: row.version + 1,
        resolvedBy: args.resolvedBy,
        resolvedAt: now,
      })
      .where(and(eq(schema.pendingHandoffs.id, row.id), eq(schema.pendingHandoffs.version, row.version)))
      .run()
    if (updateResult.changes !== 1) {
      throw new PendingHandoffVersionConflictError('Pending handoff CAS update failed')
    }

    const event = appendTaskEventInTransaction(tx, {
      dispatchTaskRowId: sourceTask.id,
      toState: nextState,
      type: 'handoff_rejected',
      payload: { pendingHandoffId: row.id, reason: args.reason },
      actorType: 'user',
      actorId: args.resolvedBy,
      causationId: row.pendingApprovalEventId ?? row.requestedEventId,
      idempotencyKey: `${row.requestKey}:rejected`,
    })

    return { taskEvents: [event], sourceFinalState: nextState }
  })

  deps.eventPublisher.publishPersistedHandoffResult(result)
  return result
}

export function buildPersistedHandoffRiskContext(
  tx: Transaction,
  args: {
    pendingHandoff: PendingHandoff
    editedDraft: PendingHandoff['editableDraft']
    resolvedToAgentId: string
  },
): RiskClassifierOptions {
  return {
    autoDispatchEnabled: false,
    allowedAutoDispatchKinds: [],
    hasFileConflict: persistedFileConflict(tx, args),
    missingCapabilities: persistedMissingCapabilities(tx, args),
    hasCrossWorkspaceTarget: false,
    hasCrossConversationTarget: false,
    hasFailedEvidence: args.pendingHandoff.originalRequest.evidence.some((item) => item.passed === false),
    hasUpstreamBlockers: sourceTaskHasUnresolvedBlockers(tx, args.pendingHandoff.sourceTaskId),
    hasMissingTargetPaths:
      args.pendingHandoff.originalRequest.relevantFiles.length === 0 &&
      args.pendingHandoff.originalRequest.changedFiles.length === 0,
    duplicateRequest: persistedDispatchKeyExists(tx, args),
  }
}

function persistedFileConflict(
  tx: Transaction,
  args: {
    pendingHandoff: PendingHandoff
    editedDraft: PendingHandoff['editableDraft']
    resolvedToAgentId: string
  },
): boolean {
  void tx
  void args
  return false
}

function persistedMissingCapabilities(
  tx: Transaction,
  args: {
    pendingHandoff: PendingHandoff
    editedDraft: PendingHandoff['editableDraft']
    resolvedToAgentId: string
  },
): string[] {
  void tx
  void args
  return []
}

function sourceTaskHasUnresolvedBlockers(tx: Transaction, sourceTaskId: string): boolean {
  void tx
  void sourceTaskId
  return false
}

function persistedDispatchKeyExists(
  tx: Transaction,
  args: {
    pendingHandoff: PendingHandoff
    editedDraft: PendingHandoff['editableDraft']
    resolvedToAgentId: string
  },
): boolean {
  const dispatchKey = buildDispatchKey(args.pendingHandoff.originalRequest, {
    resolvedToAgentId: args.resolvedToAgentId,
    pending: args.editedDraft.pending,
    acceptanceCriteria: args.editedDraft.acceptanceCriteria,
  })
  const existing = tx
    .select({ id: schema.pendingHandoffs.id })
    .from(schema.pendingHandoffs)
    .where(eq(schema.pendingHandoffs.dispatchKey, dispatchKey))
    .get()
  return Boolean(existing && existing.id !== args.pendingHandoff.id)
}

function rowToPendingHandoffInsert(row: PendingHandoff): dbSchema.PendingHandoffInsert {
  return {
    id: row.id,
    conversationId: row.conversationId,
    parentRunId: row.parentRunId,
    sourceTaskId: row.sourceTaskId,
    fromAgentId: row.fromAgentId,
    suggestedToAgentId: row.suggestedToAgentId,
    resolvedToAgentId: row.resolvedToAgentId,
    originalRequest: row.originalRequest,
    editableDraft: row.editableDraft,
    agentSuggestedRisk: row.agentSuggestedRisk,
    systemRiskLevel: row.systemRiskLevel,
    systemRiskReasons: row.systemRiskReasons,
    lineage: row.lineage,
    handoffDepth: row.handoffDepth,
    requestKey: row.requestKey,
    dispatchKey: row.dispatchKey,
    requestedEventId: row.requestedEventId,
    pendingApprovalEventId: row.pendingApprovalEventId,
    status: row.status,
    version: row.version,
    resolvedBy: row.resolvedBy,
    dispatchedTaskId: row.dispatchedTaskId,
    dispatchAttemptedAt: row.dispatchAttemptedAt,
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt,
  }
}

function pendingHandoffFromRow(row: PendingHandoffRow): PendingHandoff {
  return {
    id: row.id,
    conversationId: row.conversationId,
    parentRunId: row.parentRunId,
    sourceTaskId: row.sourceTaskId,
    fromAgentId: row.fromAgentId,
    suggestedToAgentId: row.suggestedToAgentId,
    resolvedToAgentId: row.resolvedToAgentId,
    originalRequest: row.originalRequest,
    editableDraft: row.editableDraft,
    ...(row.agentSuggestedRisk ? { agentSuggestedRisk: row.agentSuggestedRisk } : {}),
    systemRiskLevel: row.systemRiskLevel,
    systemRiskReasons: row.systemRiskReasons,
    lineage: row.lineage,
    handoffDepth: row.handoffDepth,
    requestKey: row.requestKey,
    ...(row.dispatchKey ? { dispatchKey: row.dispatchKey } : {}),
    requestedEventId: row.requestedEventId,
    ...(row.pendingApprovalEventId ? { pendingApprovalEventId: row.pendingApprovalEventId } : {}),
    status: row.status,
    version: row.version,
    ...(row.resolvedBy ? { resolvedBy: row.resolvedBy } : {}),
    ...(row.dispatchedTaskId ? { dispatchedTaskId: row.dispatchedTaskId } : {}),
    ...(row.dispatchAttemptedAt ? { dispatchAttemptedAt: row.dispatchAttemptedAt } : {}),
    createdAt: row.createdAt,
    ...(row.resolvedAt ? { resolvedAt: row.resolvedAt } : {}),
  }
}

function formatSection(title: string, values: string[]): string {
  return values.length > 0 ? `${title}:\n${values.join('\n')}` : ''
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))]
}
