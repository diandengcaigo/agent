import { and, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRow, DispatchTaskRow, WorkspaceRow } from '@/db/schema'
import type {
  AgentTaskStatusReport,
  AgentTaskStatusToolReport,
  ArtifactContent,
  HandoffDecision,
  MessagePart,
  StreamEvent,
  TaskEvent,
  TaskEventPayloadMap,
} from '@/shared/types'

import { agentRegistry } from './adapters/registry'
import type { AdapterAttachment } from './adapters/types'
import { getAttachmentAbsolutePath } from './attachment-service'

import { clearRunToolEvidence, getRunToolEvidence, type RunToolEvidence } from './dispatch-run-evidence'

import { eventBus } from './event-bus'
import { classifyHandoffRisk } from './handoff-risk'
import { newArtifactId, newRunId } from './ids'
import {
  buildPendingHandoffDraft,
  createPendingHandoffInTransaction,
  dispatchHandoffInTransaction,
  type PersistedHandoffResult,
} from './pending-handoff-service'

import { buildProjectFiles } from './project-artifact'
import { REPORT_TASK_RESULT_TOOL_NAME } from './task-result-report'
import { appendTaskEvent, appendTaskEventInTransaction, claimQueuedDispatchTask } from './task-event-service'
import { REPORT_TASK_STATUS_TOOL_NAME } from './task-status-report'

import { getEffectiveCwd } from './workspace-utils'
import { generateRetro } from './retro-service'
import { broadcastToMatchingChannels } from './notify-service'
import { ensureIncludes, extractTextFromParts } from './agent-runner-helpers'
import { buildHandoffRiskContext, materializeHandoffRequest, resolveBlockedReport, resolveHandoffTargetOutcome } from './agent-runner-handoff'
export { buildHandoffRiskContext, materializeHandoffRequest, resolveBlockedReport, resolveHandoffTargetOutcome } from './agent-runner-handoff'
export type { BlockerResolution } from './agent-runner-handoff'
import { executeOrchestratorRun as executeOrchestratorRunImpl } from './agent-runner-execution'
import { buildAdapterInput, consumeStream } from './agent-runner-runtime'
export { normalizeRemediationPlanItem } from './agent-runner-execution'
import type { ChildTaskContext, RunArgs, RunExecutionResult, RunResult } from './agent-runner-types'
import { completeDurableWorkflowByRunId, createDurableWorkflow } from './durable-workflow-service'

export type {
  AgentTargetResolution,
  ChildTaskContext,
  HandoffTargetOutcome,
  MaterializedHandoff,
  RunArgs,
  RunExecutionResult,
  RunResult,
} from './agent-runner-types'

/**
 * AgentRunner — 执行一次 Agent 调用。
 *
 * 两种分支：
 *  - executeSimpleRun       普通 Agent，消费 adapter 事件流即可
 *  - executeOrchestratorRun isOrchestrator 的 Agent，三阶段：PLAN → EXECUTE → AGGREGATE
 *
 * 详细规格见 specs/06-orchestrator-flow.md。
 */

const activeRuns = new Map<string, AbortController>()
const nativeDispatchQueue = new Set<string>()
let nativeDispatchQueueDraining = false
let nativeDispatchRecoveryStarted = false

function emptyRunExecutionResult(): RunExecutionResult {
  return { artifactIds: [], outputMessageIds: [], outputArtifacts: {} }
}

export const AgentRunner = {
  run(args: RunArgs): { runId: string; promise: Promise<RunResult> } {
    const runId = newRunId()
    const controller = new AbortController()

    // 级联：父 run abort 时子 run 也 abort
    if (args.parentSignal) {
      if (args.parentSignal.aborted) {
        controller.abort()
      } else {
        args.parentSignal.addEventListener('abort', () => controller.abort(), { once: true })
      }
    }

    activeRuns.set(runId, controller)

    const promise = executeRun(runId, controller.signal, args).finally(() => {
      activeRuns.delete(runId)
    })

    promise.catch((err) => {
      console.error('[AgentRunner] uncaught error', err)
    })

    return { runId, promise }
  },

  abort(runId: string): boolean {
    const ac = activeRuns.get(runId)
    if (!ac) return false
    ac.abort()
    return true
  },
}

// ─── 主入口 ────────────────────────────────────────────────
async function executeRun(runId: string, signal: AbortSignal, args: RunArgs): Promise<RunResult> {
  const agent = await db.query.agents.findFirst({
    where: eq(schema.agents.id, args.agentId),
  })
  if (!agent) {
    return finalizeFailed(runId, args, `Agent not found: ${args.agentId}`)
  }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.conversationId, args.conversationId),
  })
  if (!workspace) {
    return finalizeFailed(runId, args, `Workspace not found for conversation: ${args.conversationId}`)
  }

  const triggerMessage = await db.query.messages.findFirst({
    where: and(
      eq(schema.messages.id, args.triggerMessageId),
      eq(schema.messages.conversationId, args.conversationId),
    ),
  })
  if (!triggerMessage) {
    return finalizeFailed(runId, args, `Trigger message not found: ${args.triggerMessageId}`)
  }

  const prompt = args.overridePrompt ?? extractTextFromParts(triggerMessage.parts)

  // 解析 trigger message 里的附件（子 run / overridePrompt 场景不解析，避免子 agent 重复处理）
  const attachments: AdapterAttachment[] = []
  if (!args.overridePrompt) {
    for (const p of triggerMessage.parts) {
      if (p.type === 'image_attachment' || p.type === 'file_attachment') {
        const absPath = await getAttachmentAbsolutePath(p.attachmentId)
        if (absPath) {
          attachments.push({
            id: p.attachmentId,
            fileName: p.fileName,
            mimeType: p.mimeType,
            kind: p.type === 'image_attachment' ? 'image' : 'file',
            absPath,
          })
        }
      }
    }
  }

  // 写 run 记录 + 发 run.start
  await insertRun(runId, args, agent)
  publish({
    type: 'run.start',
    conversationId: args.conversationId,
    timestamp: Date.now(),
    runId,
    agentId: agent.id,
    triggerMessageId: args.triggerMessageId,
    parentRunId: args.parentRunId,
  })

  try {
    const result = agent.isOrchestrator
      ? await executeOrchestratorRun(runId, signal, args, agent, workspace, prompt, attachments)
      : await executeSimpleRun(runId, signal, args, agent, workspace, prompt, attachments)
    if (signal.aborted) {
      return await finalize(runId, args, 'aborted', result)
    }
    return await finalizeOk(runId, args, result)
  } catch (err) {
    if (signal.aborted) {
      return finalize(runId, args, 'aborted', emptyRunExecutionResult())
    }
    const msg = err instanceof Error ? err.message : String(err)
    return finalize(runId, args, 'failed', emptyRunExecutionResult(), msg)
  }
}

// ─── 普通 Agent ────────────────────────────────────────────
async function executeSimpleRun(
  runId: string,
  signal: AbortSignal,
  args: RunArgs,
  agent: AgentRow,
  workspace: WorkspaceRow,
  prompt: string,
  attachments: AdapterAttachment[],
): Promise<RunExecutionResult> {
  const baseToolNames = args.overrideToolNames ?? agent.toolNames
  const toolNames = args.requireTaskReport
    ? ensureIncludes(ensureIncludes(baseToolNames, REPORT_TASK_STATUS_TOOL_NAME), REPORT_TASK_RESULT_TOOL_NAME)
    : baseToolNames

  const adapter = agentRegistry.getAdapter(agent)
  const stream = adapter.stream(
    await buildAdapterInput(
      args,
      agent,
      runId,
      prompt,
      workspace,
      toolNames,
      args.overrideSystemPrompt,
      attachments,
    ),
    signal,
  )

  const result = await consumeStream(
    stream,
    args.agentId,
    runId,
    undefined,
    args.dispatchTaskRowId && args.childTaskContext
      ? (toolReport) =>
          processTaskStatusToolReport({
            dispatchTaskRowId: args.dispatchTaskRowId!,
            childTaskContext: args.childTaskContext!,
            toolReport,
          })
      : undefined,
  )
  if (args.parentRunId) return result

  try {
    await maybeCreateProjectArtifact({
      evidence: getRunToolEvidence(runId),
      conversationId: args.conversationId,
      agentId: args.agentId,
      result,
    })
  } finally {
    clearRunToolEvidence(runId)
  }
  return result
}

// ─── Orchestrator ──────────────────────────────────────────
async function executeOrchestratorRun(
  runId: string,
  signal: AbortSignal,
  args: RunArgs,
  agent: AgentRow,
  workspace: WorkspaceRow,
  userPrompt: string,
  attachments: AdapterAttachment[],
): Promise<RunExecutionResult> {
  return executeOrchestratorRunImpl(
    runId,
    signal,
    args,
    agent,
    workspace,
    userPrompt,
    attachments,
    {
      buildAdapterInput,
      consumeStream,
      getAdapter: (item) => agentRegistry.getAdapter(item),
      spawnRun: AgentRunner.run,
    },
  )
}

async function maybeCreateProjectArtifact(args: {
  evidence: RunToolEvidence
  conversationId: string
  agentId: string
  taskId?: string
  result: { artifactIds: string[] }
}): Promise<string | null> {
  if (args.evidence.fileWrites.length === 0) return null
  const workspace = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.conversationId, args.conversationId),
  })
  if (!workspace) return null
  const files = buildProjectFiles(args.evidence.fileWrites, getEffectiveCwd(workspace))
  if (files.length === 0) return null

  const agent = await db.query.agents.findFirst({ where: eq(schema.agents.id, args.agentId) })
  const title = `${agent?.name ?? args.agentId} · 项目产物`
  const content: ArtifactContent = {
    type: 'project',
    files,
    ...(args.taskId ? { taskId: args.taskId } : {}),
    agentId: args.agentId,
  }
  const artifactId = newArtifactId()
  const createdAt = Date.now()
  await db.insert(schema.artifacts).values({
    id: artifactId,
    conversationId: args.conversationId,
    type: 'project',
    title,
    content,
    version: 1,
    parentArtifactId: null,
    createdByAgentId: args.agentId,
    createdAt,
  })
  args.result.artifactIds.push(artifactId)
  publish({
    type: 'artifact.create',
    conversationId: args.conversationId,
    timestamp: Date.now(),
    artifact: {
      id: artifactId,
      conversationId: args.conversationId,
      type: 'project',
      title,
      content,
      version: 1,
      parentArtifactId: undefined,
      createdByAgentId: args.agentId,
      createdAt,
    },
  })
  return artifactId
}

export function enqueueNativeDispatchTask(dispatchTaskRowId: string): void {
  nativeDispatchQueue.add(dispatchTaskRowId)
  void drainNativeDispatchQueue()
}

export async function recoverQueuedNativeDispatchTasks(): Promise<void> {
  if (nativeDispatchRecoveryStarted) return
  nativeDispatchRecoveryStarted = true
  const queued = await db.query.dispatchTasks.findMany({
    where: eq(schema.dispatchTasks.currentState, 'queued'),
  })
  for (const task of queued) nativeDispatchQueue.add(task.id)
  void drainNativeDispatchQueue()
}

async function drainNativeDispatchQueue(): Promise<void> {
  if (nativeDispatchQueueDraining) return
  nativeDispatchQueueDraining = true
  try {
    while (nativeDispatchQueue.size > 0) {
      const [dispatchTaskRowId] = nativeDispatchQueue
      nativeDispatchQueue.delete(dispatchTaskRowId)
      try {
        await executeQueuedNativeDispatchTask(dispatchTaskRowId)
      } catch (error) {
        console.error('[AgentRunner] queued native dispatch failed', error)
      }
    }
  } finally {
    nativeDispatchQueueDraining = false
    if (nativeDispatchQueue.size > 0) void drainNativeDispatchQueue()
  }
}

async function executeQueuedNativeDispatchTask(dispatchTaskRowId: string): Promise<void> {
  const claimed = await claimQueuedDispatchTask(dispatchTaskRowId)
  if (!claimed) return
  publishTaskEvents([claimed.event])

  const task = claimed.task
  const parentRun = await db.query.agentRuns.findFirst({
    where: eq(schema.agentRuns.id, task.parentRunId),
  })
  if (!parentRun?.triggerMessageId) {
    await appendAndPublishTaskEvent({
      dispatchTaskRowId,
      toState: 'failed',
      type: 'task_failed',
      payload: { reason: `Parent run missing trigger message: ${task.parentRunId}` },
      actorType: 'system',
    })
    return
  }

  const agents = await loadConversationAgents(task.conversationId)
  const workspace = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.conversationId, task.conversationId),
  })
  const childTaskContext: ChildTaskContext = {
    conversationId: task.conversationId,
    parentRunId: task.parentRunId,
    childRunId: '',
    taskId: task.taskId,
    agentId: task.agentId!,
    lineage: [],
    handoffDepth: deriveHandoffDepth(task),
    workspaceId: workspace?.id ?? '',
    currentBlockers: [],
    autoDispatchEnabled: true,
    allowedAutoDispatchKinds: ['read_only', 'artifact_only'],
    maxHandoffDepth: 3,
    agents,
  }
  const { runId: childRunId, promise } = AgentRunner.run({
    agentId: task.agentId!,
    conversationId: task.conversationId,
    triggerMessageId: parentRun.triggerMessageId,
    parentRunId: task.parentRunId,
    overridePrompt: task.planItem.task,
    requireTaskReport: true,
    dispatchTaskRowId,
    childTaskContext,
  })
  childTaskContext.childRunId = childRunId
  const runArgs = { dispatchTaskRowId, childRunId, task }
  await markQueuedNativeDispatchStarted(runArgs)
  publish({
    type: 'dispatch.start',
    conversationId: task.conversationId,
    timestamp: Date.now(),
    parentRunId: task.parentRunId,
    childRunId,
    taskId: task.taskId,
    agentId: task.agentId!,
  })

  const result = await promise
  await finalizeQueuedNativeDispatchResult(dispatchTaskRowId, task, result)
  publish({
    type: 'dispatch.end',
    conversationId: task.conversationId,
    timestamp: Date.now(),
    parentRunId: task.parentRunId,
    childRunId,
    taskId: task.taskId,
    status: result.taskStatusReport?.type === 'handoff_requested' ? 'complete' : result.status,
    error: result.error,
  })
}

async function markQueuedNativeDispatchStarted(args: {
  dispatchTaskRowId: string
  childRunId: string
  task: DispatchTaskRow
}): Promise<void> {
  await db
    .update(schema.dispatchTasks)
    .set({ childRunId: args.childRunId })
    .where(eq(schema.dispatchTasks.id, args.dispatchTaskRowId))
  await appendAndPublishTaskEvent({
    dispatchTaskRowId: args.dispatchTaskRowId,
    toState: 'running',
    type: 'task_started',
    payload: { childRunId: args.childRunId },
    actorType: 'system',
  })
}

async function finalizeQueuedNativeDispatchResult(
  dispatchTaskRowId: string,
  task: DispatchTaskRow,
  result: RunResult,
): Promise<void> {
  if (result.taskReport) {
    const currentTask = await db.query.dispatchTasks.findFirst({
      where: eq(schema.dispatchTasks.id, dispatchTaskRowId),
    })
    await appendAndPublishTaskEvent({
      dispatchTaskRowId,
      ...(currentTask?.currentState === 'running' ? { toState: 'verifying' as const } : {}),
      type: 'result_submitted',
      payload: result.taskReport,
      actorType: 'agent',
      actorId: task.agentId ?? undefined,
    })
    await appendAndPublishTaskEvent({
      dispatchTaskRowId,
      type: 'verification_started',
      payload: { requiredCommands: task.planItem.requiredCommands?.length ?? 0 },
      actorType: 'system',
    })
  }

  if (result.taskStatusReport?.type === 'handoff_requested') return

  if (result.status === 'complete' && result.taskReport?.status === 'complete') {
    await appendAndPublishTaskEvent({
      dispatchTaskRowId,
      toState: 'completed',
      type: 'task_completed',
      payload: {
        summary: result.taskReport.summary,
        evidenceCount: getRunToolEvidence(result.runId).fileWrites.length + getRunToolEvidence(result.runId).commands.length,
      },
      actorType: 'system',
    })
    return
  }

  await appendAndPublishTaskEvent({
    dispatchTaskRowId,
    toState: 'failed',
    type: 'task_failed',
    payload: { reason: result.error ?? result.taskReport?.summary ?? 'Queued native dispatch failed' },
    actorType: 'system',
  })
}

async function loadConversationAgents(conversationId: string): Promise<ChildTaskContext['agents']> {
  const conversation = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
  })
  if (!conversation || conversation.agentIds.length === 0) return []
  const agents = await db.query.agents.findMany({
    where: inArray(schema.agents.id, conversation.agentIds),
  })
  return agents.map((agent) => ({
    id: agent.id,
    name: agent.name,
    isOrchestrator: agent.isOrchestrator,
    capabilities: agent.capabilities,
    toolNames: agent.toolNames,
  }))
}

function deriveHandoffDepth(task: DispatchTaskRow): number {
  const lineage = task.planItem.task.match(/Lineage:\n([\s\S]*?)(?:\n\n|$)/)?.[1]
  if (!lineage) return 0
  return lineage
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean).length
}

async function processTaskStatusToolReport(args: {
  dispatchTaskRowId: string
  childTaskContext: ChildTaskContext
  toolReport: AgentTaskStatusToolReport
}): Promise<void> {
  if (args.toolReport.type === 'progress') {
    const event = await appendTaskEvent({
      dispatchTaskRowId: args.dispatchTaskRowId,
      type: 'progress_reported',
      payload: taskStatusReportWithoutToolHandoff(args.toolReport),
      actorType: 'agent',
      actorId: args.childTaskContext.agentId,
    })
    publishTaskEvents([event])
    return
  }

  if (args.toolReport.type === 'blocked') {
    if (!args.toolReport.blockerType) throw new Error('blocked report requires blockerType')
    const resolution = resolveBlockedReport(args.toolReport.blockerType)
    const blockedEvent = await appendTaskEvent({
      dispatchTaskRowId: args.dispatchTaskRowId,
      toState: resolution.action === 'transition' ? resolution.state : undefined,
      type: 'task_blocked',
      payload: taskStatusReportWithoutToolHandoff(args.toolReport),
      actorType: 'agent',
      actorId: args.childTaskContext.agentId,
    })
    publishTaskEvents([blockedEvent])

    if (resolution.action === 'fail') {
      const failedEvent = await appendTaskEvent({
        dispatchTaskRowId: args.dispatchTaskRowId,
        toState: 'failed',
        type: 'task_failed',
        payload: { reason: resolution.reason },
        actorType: 'orchestrator',
        causationId: blockedEvent.id,
      })
      publishTaskEvents([failedEvent])
    }

    return
  }

  if (args.toolReport.type !== 'handoff_requested' || !args.toolReport.handoff) return

  const materialized = materializeHandoffRequest(args.toolReport.handoff, args.childTaskContext)
  const request = materialized.request
  const targetOutcome = resolveHandoffTargetOutcome(materialized.targetResolution, args.childTaskContext)
  const result = db.transaction((tx): PersistedHandoffResult => {
    const requestedEvent = appendTaskEventInTransaction(tx, {
      dispatchTaskRowId: args.dispatchTaskRowId,
      type: 'handoff_requested',
      payload: request,
      actorType: 'agent',
      actorId: args.childTaskContext.agentId,
      idempotencyKey: `${request.requestKey}:requested`,
    })
    const taskEvents: TaskEvent[] = [requestedEvent]

    if (targetOutcome.action === 'replan') {
      return { taskEvents, sourceFinalState: 'running' }
    }

    if (targetOutcome.action === 'reject') {
      const rejectedEvent = appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: args.dispatchTaskRowId,
        toState: 'waiting_input',
        type: 'handoff_rejected',
        payload: { reason: targetOutcome.reason },
        actorType: 'orchestrator',
        causationId: requestedEvent.id,
        idempotencyKey: `${request.requestKey}:target_rejected`,
      })
      return { taskEvents: [...taskEvents, rejectedEvent], sourceFinalState: 'waiting_input' }
    }

    const riskOptions = buildHandoffRiskContext(request, args.childTaskContext, materialized.registryUnknowns)
    if (targetOutcome.forceHighRisk) {
      riskOptions.hasAmbiguousTarget = true
    }
    const decision: HandoffDecision = targetOutcome.forcePending
      ? {
          requestId: request.id,
          resolvedToAgentId: null,
          decision: 'pending_approval',
          systemRiskLevel: 'high',
          systemRiskReasons: [{ code: 'target_resolution', message: 'Target requires manual approval', weight: 5 }],
        }
      : classifyHandoffRisk(request, riskOptions)

    if (decision.decision === 'auto_approved' && decision.resolvedToAgentId) {
      const dispatched = dispatchHandoffInTransaction({
        tx,
        conversationId: args.childTaskContext.conversationId,
        parentRunId: args.childTaskContext.parentRunId,
        sourceDispatchTaskRowId: args.dispatchTaskRowId,
        approvalCauseEventId: requestedEvent.id,
        originalRequest: request,
        resolvedToAgentId: decision.resolvedToAgentId,
        editedDraft: buildPendingHandoffDraft({
          suggestedToAgentId: decision.resolvedToAgentId,
          pending: request.pending,
          acceptanceCriteria: request.acceptanceCriteria,
        }),
        decisionSource: 'policy',
      })
      return { ...dispatched, taskEvents: [...taskEvents, ...dispatched.taskEvents] }
    }

    const pending = createPendingHandoffInTransaction({
      tx,
      sourceDispatchTaskRowId: args.dispatchTaskRowId,
      requestedEventId: requestedEvent.id,
      conversationId: args.childTaskContext.conversationId,
      parentRunId: args.childTaskContext.parentRunId,
      request,
      decision,
    })
    return { ...pending, taskEvents: [...taskEvents, ...pending.taskEvents] }
  })

  emitPersistedHandoffResult(result)
}

function taskStatusReportWithoutToolHandoff(report: AgentTaskStatusToolReport): AgentTaskStatusReport {
  return {
    type: report.type,
    summary: report.summary,
    ...(report.blockerType ? { blockerType: report.blockerType } : {}),
    ...(report.blockers ? { blockers: report.blockers } : {}),
    ...(report.completed ? { completed: report.completed } : {}),
    ...(report.pending ? { pending: report.pending } : {}),
    ...(report.changedFiles ? { changedFiles: report.changedFiles } : {}),
    ...(report.artifactIds ? { artifactIds: report.artifactIds } : {}),
    ...(report.evidence ? { evidence: report.evidence } : {}),
  }
}

function emitPersistedHandoffResult(result: PersistedHandoffResult): void {
  publishTaskEvents(result.taskEvents)
  const timestamp = Date.now()
  const conversationId = result.pendingHandoff?.conversationId ?? result.taskEvents[0]?.conversationId
  if (!conversationId) throw new Error('Persisted handoff result has no conversation id')

  if (result.pendingHandoff) {
    publish({
      type: 'handoff.pending',
      conversationId: result.pendingHandoff.conversationId,
      pendingHandoff: result.pendingHandoff,
      timestamp,
    })
  }
  if (result.dispatchedTaskId) {
    publish({
      type: 'handoff.resolved',
      conversationId,
      pendingId: result.pendingHandoff?.id,
      dispatchedTaskId: result.dispatchedTaskId,
      status: 'dispatched',
      timestamp,
    })
  }
  if (result.dispatchTaskRowId && result.dispatchedTaskId) {
    enqueueNativeDispatchTask(result.dispatchTaskRowId)
    publish({
      type: 'dispatch.task_queued',
      conversationId,
      dispatchTaskRowId: result.dispatchTaskRowId,
      taskId: result.dispatchedTaskId,
      timestamp,
    })
  }
}


// ─── DB / 事件辅助 ─────────────────────────────────────────
async function insertRun(runId: string, args: RunArgs, agent: AgentRow) {
  await db.insert(schema.agentRuns).values({
    id: runId,
    conversationId: args.conversationId,
    agentId: agent.id,
    triggerMessageId: args.triggerMessageId,
    status: 'running',
    parentRunId: args.parentRunId,
    startedAt: Date.now(),
  })
  await createDurableWorkflow(args.conversationId, {
    runId,
    workflowName: agent.isOrchestrator ? 'orchestrator' : 'agent',
    leaseOwner: agent.id,
    leaseMs: 5 * 60_000,
  })
}

// Phase 1 helper: resolve conversation's projectId and trigger retro
async function triggerRetroForRun(conversationId: string): Promise<void> {
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
    columns: { projectId: true, autoRetroEnabled: true },
  })
  if (conv?.projectId && conv.autoRetroEnabled !== false) {
    await generateRetro(conversationId, conv.projectId)
  }
}

async function finalize(
  runId: string,
  args: RunArgs,
  status: 'complete' | 'failed' | 'aborted',
  result: RunExecutionResult,
  error?: string,
): Promise<RunResult> {
  const finishedAt = Date.now()

  if (status === 'failed' || status === 'aborted') {
    await persistUnresolvedToolFailures(runId, args.conversationId, status, error, finishedAt)
  }

  await db
    .update(schema.agentRuns)
    .set({ status, finishedAt, error: error ?? null })
    .where(eq(schema.agentRuns.id, runId))
  await completeDurableWorkflowByRunId(runId, status, error ?? null)

  await db
    .update(schema.messages)
    .set({
      status: status === 'complete' ? 'complete' : status === 'aborted' ? 'aborted' : 'error',
    })
    .where(and(eq(schema.messages.runId, runId), eq(schema.messages.status, 'streaming')))

  // 失败 / 中止时把错误信息暴露给用户：如果该 run 已有 streaming message，把
  // 错误作为新 text part 追加；否则新建一条 system message 显示错误。
  if (status === 'failed' || status === 'aborted') {
    await emitErrorVisualisation(runId, args, status, error, result.outputMessageIds)
  }

  await db
    .update(schema.conversations)
    .set({ updatedAt: finishedAt })
    .where(eq(schema.conversations.id, args.conversationId))

  publish({
    type: 'run.end',
    conversationId: args.conversationId,
    timestamp: finishedAt,
    runId,
    status,
    error,
  })

  // Phase 1: ...
  if (status === 'complete') {
    void triggerRetroForRun(args.conversationId).catch((err) => {
      console.warn('[agent-runner] retro trigger failed', err)
    })
    // Phase 5: notify completion
    void broadcastToMatchingChannels(
      ['run.complete'],
      { title: 'Agent 运行完成', body: `会话 ${args.conversationId} 运行完成`, conversationId: args.conversationId, runId },
    ).catch(() => undefined)
  }

  if (status === 'failed' || status === 'aborted') {
    void broadcastToMatchingChannels(
      ['run.failed'],
      { title: 'Agent 运行失败', body: `会话 ${args.conversationId} 运行${status}`, conversationId: args.conversationId, runId },
    ).catch(() => undefined)
  }

  return {
    runId,
    status,
    error,
    artifactIds: result.artifactIds,
    outputMessageIds: result.outputMessageIds,
    outputArtifacts: result.outputArtifacts,
    ...(result.taskReport ? { taskReport: result.taskReport } : {}),
    ...(result.taskStatusReport ? { taskStatusReport: result.taskStatusReport } : {}),
  }
}

async function emitErrorVisualisation(
  runId: string,
  args: RunArgs,
  status: 'failed' | 'aborted',
  error: string | undefined,
  outputMessageIds: string[],
): Promise<void> {
  const errorText = status === 'aborted' ? '[已中止]' : `[失败] ${error ?? '未知错误'}`
  const now = Date.now()

  // 优先：把错误追加到该 run 最近的 agent message（如果存在）
  const lastMessageId = outputMessageIds[outputMessageIds.length - 1]
  if (lastMessageId) {
    const msg = await db.query.messages.findFirst({
      where: eq(schema.messages.id, lastMessageId),
    })
    if (msg) {
      const parts: MessagePart[] = [...msg.parts, { type: 'text', content: errorText }]
      await db.update(schema.messages).set({ parts }).where(eq(schema.messages.id, lastMessageId))
      publish({
        type: 'part.start',
        conversationId: args.conversationId,
        timestamp: now,
        messageId: lastMessageId,
        partIndex: parts.length - 1,
        part: { type: 'text', content: errorText },
      })
      return
    }
  }

  // 否则：新建一条 error message
  const errorMessageId = `msg_err_${runId}`
  await db.insert(schema.messages).values({
    id: errorMessageId,
    conversationId: args.conversationId,
    role: 'agent',
    agentId: args.agentId,
    parts: [{ type: 'text', content: errorText }],
    status: 'error',
    mentionedAgentIds: [],
    runId,
    createdAt: now,
  })
  publish({
    type: 'message.start',
    conversationId: args.conversationId,
    timestamp: now,
    messageId: errorMessageId,
    agentId: args.agentId,
    runId,
  })
  publish({
    type: 'part.start',
    conversationId: args.conversationId,
    timestamp: now,
    messageId: errorMessageId,
    partIndex: 0,
    part: { type: 'text', content: errorText },
  })
  publish({
    type: 'message.end',
    conversationId: args.conversationId,
    timestamp: now,
    messageId: errorMessageId,
  })
}

async function persistUnresolvedToolFailures(
  runId: string,
  conversationId: string,
  status: 'failed' | 'aborted',
  error: string | undefined,
  timestamp: number,
): Promise<void> {
  const messages = await db.query.messages.findMany({
    where: eq(schema.messages.runId, runId),
  })
  const result = buildUnresolvedToolFailureResult(status, error)

  for (const message of messages) {
    const nextParts = [...message.parts]
    const completedCallIds = new Set<string>()
    for (const part of nextParts) {
      if (part.type === 'tool_result') completedCallIds.add(part.callId)
    }

    const missingCallIds: string[] = []
    for (const part of nextParts) {
      if (part.type !== 'tool_use' || completedCallIds.has(part.callId)) continue
      nextParts.push({
        type: 'tool_result',
        callId: part.callId,
        result,
        isError: true,
      })
      completedCallIds.add(part.callId)
      missingCallIds.push(part.callId)
    }

    if (missingCallIds.length === 0) continue

    await db
      .update(schema.messages)
      .set({ parts: nextParts })
      .where(eq(schema.messages.id, message.id))
    for (const callId of missingCallIds) {
      publish({
        type: 'tool.result',
        conversationId,
        timestamp,
        messageId: message.id,
        callId,
        result,
        isError: true,
      })
    }
  }
}

function buildUnresolvedToolFailureResult(
  status: 'failed' | 'aborted',
  error: string | undefined,
): string {
  if (status === 'aborted') return '工具调用未完成：本次运行已中止。'
  return error
    ? `工具调用未完成：本次运行失败。${error}`
    : '工具调用未完成：本次运行失败。'
}

function finalizeOk(
  runId: string,
  args: RunArgs,
  result: RunExecutionResult,
) {
  return finalize(runId, args, 'complete', result)
}

function finalizeFailed(runId: string, args: RunArgs, error: string) {
  return finalize(runId, args, 'failed', emptyRunExecutionResult(), error)
}

function publish(event: StreamEvent): void {
  eventBus.publish(event)
}

function publishTaskEvents(events: Extract<StreamEvent, { type: 'task.event' }>['event'][]): void {
  for (const event of events) {
    publish({
      type: 'task.event',
      conversationId: event.conversationId,
      timestamp: Date.now(),
      event,
    })
  }
}

async function appendAndPublishTaskEvent<K extends keyof TaskEventPayloadMap>(
  args: Parameters<typeof appendTaskEvent<K>>[0],
): Promise<TaskEvent> {
  const event = await appendTaskEvent(args)
  publishTaskEvents([event])
  return event
}





