import { and, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRow, DispatchTaskRow, WorkspaceRow } from '@/db/schema'
import type {
  AgentTaskStatusReport,
  AgentTaskStatusToolReport,
  ArtifactContent,
  DispatchTaskEndStatus,
  HandoffDecision,
  StreamEvent,
  TaskEvent,
  TaskEventPayloadMap,
} from '@/shared/types'

import { agentRegistry } from './adapters/registry'
import type { AdapterAttachment } from './adapters/types'
import { getAttachmentAbsolutePath } from './attachment-service'

import { clearRunToolEvidence, getRunToolEvidence, type RunToolEvidence } from './dispatch-run-evidence'

import {
  enqueueDispatch,
  dequeueNext,
  tryStartDraining,
  finishDraining,
  tryStartRecovery,
  hasQueuedItems,
} from './dispatch-queue-service'

import { eventBus } from './event-bus'
import { initOutcomeRecorder } from './self-improvement/outcome-recorder'
import { WorkerReconciler } from './worker-reconciler'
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
import { ensureIncludes, extractTextFromParts } from './agent-runner-helpers'
import { buildHandoffRiskContext, materializeHandoffRequest, resolveBlockedReport, resolveHandoffTargetOutcome } from './agent-runner-handoff'
export { buildHandoffRiskContext, materializeHandoffRequest, resolveBlockedReport, resolveHandoffTargetOutcome } from './agent-runner-handoff'
export type { BlockerResolution } from './agent-runner-handoff'
import { executeOrchestratorRun as executeOrchestratorRunImpl } from './agent-runner-execution'
import { buildAdapterInput, consumeStream } from './agent-runner-runtime'
import { MeshRouter } from './mesh/mesh-router'
import { MeshClient } from './mesh/mesh-client'
import { MeshDiscoveryService } from './mesh/discovery'
export { normalizeRemediationPlanItem } from './agent-runner-execution'
import type { ChildTaskContext, RunArgs, RunExecutionResult, RunResult } from './agent-runner-types'
import {
  createRun,
  publishRunStart,
  completeRun,
  failRun,
  abortRun as serviceAbortRun,
} from './run-service'
import { getGuardService } from './guard/guard-service'
import '@/server/trace-v2/index'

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

// 启动 outcome recorder（幂等，模块导入时自动注册）
initOutcomeRecorder()

// 启动 Worker 自愈 Reconciler（幂等，60s 巡检）
WorkerReconciler.start()

// ── Mesh Router (feature flag: MESH_ENABLED, default on) ──
let sharedMeshRouter: MeshRouter | null | undefined = undefined

function getMeshRouter(): MeshRouter | null {
  if (sharedMeshRouter !== undefined) return sharedMeshRouter
  if (process.env.MESH_ENABLED === 'false') {
    sharedMeshRouter = null
    return null
  }
  const client = new MeshClient()
  const discovery = new MeshDiscoveryService()
  discovery.start()
  sharedMeshRouter = new MeshRouter({ client, discovery })
  return sharedMeshRouter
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

    const promise = (async () => {
      const router = getMeshRouter()
      if (router && router.canHandle(args)) {
        try {
          const events = await router.execute(args)
          for (const event of events) {
            eventBus.publish(event)
          }
          return { runId, status: 'complete' as const, artifactIds: [], outputMessageIds: [], outputArtifacts: {} }
        } catch (err) {
          return failRun(runId, args, String(err))
        }
      }
      return executeRun(runId, controller.signal, args)
    })().finally(() => {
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
    return failRun(runId, args, `Agent not found: ${args.agentId}`)
  }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.conversationId, args.conversationId),
  })
  if (!workspace) {
    return failRun(runId, args, `Workspace not found for conversation: ${args.conversationId}`)
  }

  const triggerMessage = await db.query.messages.findFirst({
    where: and(
      eq(schema.messages.id, args.triggerMessageId),
      eq(schema.messages.conversationId, args.conversationId),
    ),
  })
  if (!triggerMessage) {
    return failRun(runId, args, `Trigger message not found: ${args.triggerMessageId}`)
  }

  const prompt = args.overridePrompt ?? extractTextFromParts(triggerMessage.parts)

  // ─── V10 WP5 Governance: Guard check ───
  const guardService = getGuardService()
  const { decision: guardDecision } = guardService.scanAndDecide(prompt)

  if (guardDecision.action === 'block') {
    return failRun(runId, args, `[Guard] ${guardDecision.reason}`)
  }

  if (guardDecision.action === 'audit') {
    // Log audit event — continue execution
    console.warn(`[Guard] Audit: ${guardDecision.reason}`)
  }
  // ─── End guard check ───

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
  await createRun(runId, args, agent.id)
  publishRunStart(runId, args, agent.id)

  try {
    const result = agent.isOrchestrator
      ? await executeOrchestratorRun(runId, signal, args, agent, workspace, prompt, attachments)
      : await executeSimpleRun(runId, signal, args, agent, workspace, prompt, attachments)
    if (signal.aborted) {
      return await serviceAbortRun(runId, args, result)
    }
    return await completeRun(runId, args, result)
  } catch (err) {
    if (signal.aborted) {
      return failRun(runId, args, 'Aborted by signal')
    }
    const msg = err instanceof Error ? err.message : String(err)
    return failRun(runId, args, msg)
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
  enqueueDispatch(dispatchTaskRowId)
  void drainNativeDispatchQueue()
}

export async function recoverQueuedNativeDispatchTasks(): Promise<void> {
  if (!tryStartRecovery()) return
  const queued = await db.query.dispatchTasks.findMany({
    where: eq(schema.dispatchTasks.currentState, 'queued'),
  })
  for (const task of queued) enqueueDispatch(task.id)
  void drainNativeDispatchQueue()
}

async function drainNativeDispatchQueue(): Promise<void> {
  if (!tryStartDraining()) return
  try {
    while (hasQueuedItems()) {
      const dispatchTaskRowId = dequeueNext()
      if (!dispatchTaskRowId) continue
      try {
        await executeQueuedNativeDispatchTask(dispatchTaskRowId)
      } catch (error) {
        console.error('[AgentRunner] queued native dispatch failed', error)
      }
    }
  } finally {
    finishDraining()
    if (hasQueuedItems()) void drainNativeDispatchQueue()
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
    status: result.taskStatusReport?.type === 'handoff_requested' ? 'complete' : result.status as DispatchTaskEndStatus,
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


// ─── Event helpers (still local) ────────────────────────────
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





