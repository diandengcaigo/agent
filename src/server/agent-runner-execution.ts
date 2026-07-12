import path from 'node:path'
import { existsSync } from 'node:fs'

import { and, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRow, WorkspaceRow } from '@/db/schema'
import type {
  AgentTaskStatusToolReport,
  ArtifactContent,
  DispatchExpectedOutputType,
  DispatchPlanItem,
  DispatchTaskInput,
  DispatchTaskEndStatus,
  StreamEvent,
  TaskEvent,
  TaskEventPayloadMap,
  TaskResultReport,
} from '@/shared/types'

import type { AdapterAttachment, AdapterInput } from './adapters/types'
import { eventBus } from './event-bus'
import { newArtifactId, newId } from './ids'
import { pendingDispatchPlans, type PlanReviewOutcome } from './pending-dispatch-plans'
import { buildProjectFiles } from './project-artifact'
import { evaluateTaskResultReport } from './task-result-report'
import {
  appendTaskEvent,
  appendTaskEventInTransaction,
  claimQueuedDispatchTask,
} from './task-event-service'
import { executeBashCommand } from './tools/bash'
import { assertPathWithinWorkspace, getEffectiveCwd } from './workspace-utils'
import { ensureIncludes, escapeXml } from './agent-runner-helpers'
import {
  buildAggregatePrompt as buildAggregatePromptV2,
  buildOrchestratorAggregatePrompt as buildOrchestratorAggregatePromptV2,
  buildOrchestratorPlanPrompt as buildOrchestratorPlanPromptV2,
  buildSubAgentPrompt as buildSubAgentPromptV2,
} from './agent-runner-prompts'
import { buildReplanContext, buildReviseContext, compileDispatchPlan, extractPlanTasksToolArgs, getRequiredExpectedOutputs, parseDispatchPlanToolArgs, shouldReplan, validateDispatchPlan, type ReplanConflictView, type ReplanTaskView } from './dispatch-plan'
import { clearFileWrites, detectWaveConflicts, getBashFileWrites, getFileWrites, type FileWriteConflict, type RunFileWrites } from './dispatch-file-writes'
import { clearRunToolEvidence, getRunToolEvidence, recordRunCommand, type RunToolEvidence } from './dispatch-run-evidence'
import type { RunArgs, RunExecutionResult, RunResult, ChildTaskContext } from './agent-runner-types'

export interface OrchestratorExecutionServices {
  buildAdapterInput: (
    args: RunArgs,
    agent: AgentRow,
    runId: string,
    prompt: string,
    workspace: WorkspaceRow,
    toolNames: string[],
    systemPromptOverride: string | undefined,
    attachments: AdapterAttachment[],
  ) => Promise<AdapterInput>
  consumeStream: (
    stream: AsyncIterable<StreamEvent>,
    agentId: string,
    runId: string,
    onToolCall?: (event: ToolCallEvent) => ToolCallControl,
    onTaskStatusReport?: (report: AgentTaskStatusToolReport) => Promise<void>,
  ) => Promise<RunExecutionResult>
  getAdapter: (agent: AgentRow) => { stream: (input: AdapterInput, signal: AbortSignal) => AsyncIterable<StreamEvent> }
  spawnRun: (args: RunArgs) => { runId: string; promise: Promise<RunResult> }
}

type ToolCallEvent = Extract<StreamEvent, { type: 'tool.call' }>
type ToolCallControl =
  | void
  | {
      stop: true
      result?: unknown
      isError?: boolean
    }

interface DispatchTaskResult {
  runId: string | null
  runIds?: string[]
  status: DispatchTaskEndStatus
  error?: string
  artifactIds: string[]
  outputMessageIds: string[]
  outputArtifacts: Record<string, string>
  taskReport?: TaskResultReport
  taskStatusReport?: AgentTaskStatusToolReport
}

interface ChildAttemptEvaluation {
  rawResult: DispatchTaskResult
  result: DispatchTaskResult
  evidence: RunToolEvidence
  verificationResults: VerificationCommandResult[]
}

interface VerificationCommandResult {
  command: string
  cwd?: string
  exitCode: number | null
  timedOut: boolean
  ok: boolean
  output?: string
  error?: string
  prepare?: boolean
}

interface BlockedDependency {
  taskId: string
  result: DispatchTaskResult
}

interface ResolvedTaskInput {
  input: DispatchTaskInput
  type: DispatchExpectedOutputType | null
  artifactId: string | null
  missing: boolean
}

interface DagContext {
  parentRunId: string
  conversationId: string
  triggerMessageId: string
  workspace: WorkspaceRow
  signal: AbortSignal
  seedResults?: Map<string, DispatchTaskResult>
  externalPlanItems?: readonly DispatchPlanItem[]
  dispatchTaskRowIds?: Map<string, string>
  agents: ChildTaskContext['agents']
  services: OrchestratorExecutionServices
}

const ASK_USER_TOOL_NAME = 'ask_user'
const ORCHESTRATOR_PLAN_ALLOWED_TOOLS = new Set([
  'plan_tasks',
  ASK_USER_TOOL_NAME,
  'fs_list',
  'fs_read',
  'read_artifact',
  'read_attachment',
])
const MAX_DISPATCH_ROUNDS = 4
export const MAX_CHILD_TASK_ATTEMPTS = 4
const DEFAULT_VERIFICATION_TIMEOUT_MS = 5 * 60_000
const DEFAULT_PREPARE_TIMEOUT_MS = 10 * 60_000
const MAX_CONCURRENT_SUB_AGENT_RUNS = 4
function createSemaphore(limit: number) {
  let active = 0
  const queue: Array<{
    resolve: (release: () => void) => void
    reject: (err: Error) => void
    signal: AbortSignal
    onAbort: () => void
  }> = []

  function createRelease(): () => void {
    let released = false
    return () => {
      if (released) return
      released = true
      active--
      drain()
    }
  }

  function drain(): void {
    while (active < limit && queue.length > 0) {
      const waiter = queue.shift()
      if (!waiter) return
      waiter.signal.removeEventListener('abort', waiter.onAbort)
      if (waiter.signal.aborted) continue
      active++
      waiter.resolve(createRelease())
    }
  }

  return {
    acquire(signal: AbortSignal): Promise<() => void> {
      if (signal.aborted) return Promise.reject(new Error('Semaphore acquire aborted'))
      if (active < limit) {
        active++
        return Promise.resolve(createRelease())
      }

      return new Promise((resolve, reject) => {
        const waiter = {
          resolve,
          reject,
          signal,
          onAbort: () => {
            const idx = queue.indexOf(waiter)
            if (idx >= 0) queue.splice(idx, 1)
            reject(new Error('Semaphore acquire aborted'))
          },
        }
        signal.addEventListener('abort', waiter.onAbort, { once: true })
        queue.push(waiter)
      })
    },
  }
}

const subAgentRunSemaphore = createSemaphore(MAX_CONCURRENT_SUB_AGENT_RUNS)

function emptyRunExecutionResult(): RunExecutionResult {
  return { artifactIds: [], outputMessageIds: [], outputArtifacts: {} }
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

export async function executeOrchestratorRun(
  runId: string,
  signal: AbortSignal,
  args: RunArgs,
  agent: AgentRow,
  workspace: WorkspaceRow,
  userPrompt: string,
  attachments: AdapterAttachment[],
  services: OrchestratorExecutionServices,
): Promise<RunExecutionResult> {
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, args.conversationId),
  })
  if (!conv) throw new Error(`Conversation not found: ${args.conversationId}`)

  const otherAgentIds = conv.agentIds.filter((id) => id !== agent.id)
  const otherAgents =
    otherAgentIds.length > 0
      ? await db.query.agents.findMany({ where: inArray(schema.agents.id, otherAgentIds) })
      : []

  const allArtifactIds: string[] = []
  const allOutputMessageIds: string[] = []
  const allOutputArtifacts: Record<string, string> = {}

  const mergedResults = new Map<string, DispatchTaskResult>()
  const planItemsById = new Map<string, DispatchPlanItem>()
  let lastConflicts: FileWriteConflict[] = []

  for (let round = 1; round <= MAX_DISPATCH_ROUNDS; round++) {
    if (signal.aborted) throw new Error('Orchestrator run aborted')

    const replanContext =
      round === 1
        ? null
        : buildReplanContext(toReplanViews(planItemsById, mergedResults), toReplanConflicts(lastConflicts))

    const { plan: initialPlan, planRun } = await runPlanStage(
      args,
      agent,
      runId,
      workspace,
      userPrompt,
      otherAgents,
      round === 1 ? attachments : [],
      signal,
      replanContext,
      [...planItemsById.values()],
      services,
    )
    allArtifactIds.push(...planRun.artifactIds)
    allOutputMessageIds.push(...planRun.outputMessageIds)
    Object.assign(allOutputArtifacts, planRun.outputArtifacts)

    if (!initialPlan) {
      if (round === 1) {
        return {
          artifactIds: allArtifactIds,
          outputMessageIds: allOutputMessageIds,
          outputArtifacts: allOutputArtifacts,
        }
      }
      break
    }

    let plan = initialPlan
    let approvedPlan: DispatchPlanItem[] | null = null
    let reviewing = true
    while (reviewing) {
      const outcome = await waitForDispatchPlanReview({
        conversationId: args.conversationId,
        agentId: agent.id,
        runId,
        plan,
        availableAgents: otherAgents,
        orchestratorAgentId: agent.id,
        resolvedExternalTasks: [...planItemsById.values()],
        signal,
      })
      if (outcome.kind === 'approve') {
        approvedPlan = outcome.plan
        reviewing = false
      } else if (outcome.kind === 'reject') {
        reviewing = false
      } else {
        const revised = await runPlanStage(
          args,
          agent,
          runId,
          workspace,
          userPrompt,
          otherAgents,
          [],
          signal,
          buildReviseContext(plan, outcome.feedback),
          [...planItemsById.values()],
          services,
        )
        allArtifactIds.push(...revised.planRun.artifactIds)
        allOutputMessageIds.push(...revised.planRun.outputMessageIds)
        Object.assign(allOutputArtifacts, revised.planRun.outputArtifacts)
        if (revised.plan) plan = revised.plan
      }
    }

    if (!approvedPlan) {
      if (signal.aborted) throw new Error('Orchestrator run aborted')
      if (round === 1) {
        return {
          artifactIds: allArtifactIds,
          outputMessageIds: allOutputMessageIds,
          outputArtifacts: allOutputArtifacts,
        }
      }
      break
    }

    publish({
      type: 'dispatch.plan',
      conversationId: args.conversationId,
      timestamp: Date.now(),
      runId,
      plan: approvedPlan,
    })
    for (const item of approvedPlan) planItemsById.set(item.id, item)

    const { results, conflicts } = await executeDag(approvedPlan, {
      parentRunId: runId,
      conversationId: args.conversationId,
      triggerMessageId: args.triggerMessageId,
      workspace,
      signal,
      seedResults: mergedResults,
      externalPlanItems: [...planItemsById.values()],
      agents: [agent, ...otherAgents].map((item) => ({
        id: item.id,
        name: item.name,
        isOrchestrator: item.isOrchestrator,
        capabilities: item.capabilities,
        toolNames: item.toolNames,
      })),
      services,
    })
    for (const [taskId, r] of results) mergedResults.set(taskId, r)
    lastConflicts = conflicts

    const roundViews = approvedPlan.map<ReplanTaskView>((t) => ({
      taskId: t.id,
      agentId: t.agentId,
      status: results.get(t.id)?.status ?? 'skipped',
      error: results.get(t.id)?.error,
    }))
    if (!shouldReplan(roundViews, toReplanConflicts(conflicts))) break
  }

  for (const r of mergedResults.values()) {
    allArtifactIds.push(...r.artifactIds)
    allOutputMessageIds.push(...r.outputMessageIds)
    Object.assign(allOutputArtifacts, r.outputArtifacts)
  }

  const aggregateSystemPrompt = buildOrchestratorAggregatePromptV2(agent.systemPrompt)
  const aggregateUserPrompt = await buildAggregatePromptV2(
    userPrompt,
    [...planItemsById.values()],
    mergedResults,
    lastConflicts,
    workspace,
  )
  const aggregateToolNames = agent.toolNames.filter(
    (n) => n !== 'plan_tasks' && n !== ASK_USER_TOOL_NAME,
  )

  const aggStream = services
    .getAdapter(agent)
    .stream(
      await services.buildAdapterInput(
        args,
        agent,
        runId,
        aggregateUserPrompt,
        workspace,
        aggregateToolNames,
        aggregateSystemPrompt,
        [],
      ),
      signal,
    )

  const aggRun = await services.consumeStream(aggStream, agent.id, runId)
  allArtifactIds.push(...aggRun.artifactIds)
  allOutputMessageIds.push(...aggRun.outputMessageIds)
  Object.assign(allOutputArtifacts, aggRun.outputArtifacts)

  return {
    artifactIds: allArtifactIds,
    outputMessageIds: allOutputMessageIds,
    outputArtifacts: allOutputArtifacts,
  }
}

async function runPlanStage(
  args: RunArgs,
  agent: AgentRow,
  runId: string,
  workspace: WorkspaceRow,
  userPrompt: string,
  otherAgents: AgentRow[],
  attachments: AdapterAttachment[],
  signal: AbortSignal,
  replanContext: string | null,
  resolvedExternalTasks: readonly DispatchPlanItem[] = [],
  services: OrchestratorExecutionServices,
): Promise<{ plan: DispatchPlanItem[] | null; planRun: RunExecutionResult }> {
  const planSystemPrompt = buildOrchestratorPlanPromptV2(agent.systemPrompt, otherAgents, workspace)
  const planToolNames = ensureIncludes(
    ensureIncludes(
      agent.toolNames.filter((name) => ORCHESTRATOR_PLAN_ALLOWED_TOOLS.has(name)),
      'plan_tasks',
    ),
    ASK_USER_TOOL_NAME,
  )
  const effectivePrompt = replanContext
    ? `${replanContext}\n\n<original_request>\n${userPrompt}\n</original_request>`
    : userPrompt

  const planRef: { value: DispatchPlanItem[] | null } = { value: null }
  const planStream = services
    .getAdapter(agent)
    .stream(
      await services.buildAdapterInput(
        args,
        agent,
        runId,
        effectivePrompt,
        workspace,
        planToolNames,
        planSystemPrompt,
        attachments,
      ),
      signal,
    )
  const planRun = await services.consumeStream(planStream, agent.id, runId, (event) => {
    if (event.type === 'tool.call') {
      const planArgs = extractPlanTasksToolArgs(event)
      if (planArgs === null) return
      const plan = parseDispatchPlanToolArgs(planArgs)
      planRef.value = plan
      return {
        stop: true,
        result: { acknowledged: true, taskCount: plan.length },
      }
    }
  })
  const raw = planRef.value
  const normalizedRaw = raw && replanContext ? raw.map(normalizeRemediationPlanItem) : raw
  const plan = normalizedRaw
    ? compileAndValidateDispatchPlan(normalizedRaw, otherAgents, agent.id, resolvedExternalTasks)
    : null
  return { plan, planRun }
}

export function normalizeRemediationPlanItem(item: DispatchPlanItem): DispatchPlanItem {
  if (!isReadOnlyRemediationPlanItem(item)) return item

  const expectedOutputs = (item.expectedOutputs ?? []).filter((output) => output.type !== 'project')
  const normalized: DispatchPlanItem = {
    ...item,
    taskKind: 'analysis',
  }

  if (expectedOutputs.length > 0) {
    normalized.expectedOutputs = expectedOutputs
  } else {
    delete normalized.expectedOutputs
  }
  delete normalized.expectedWorkspaceChanges
  delete normalized.requiredCommands
  delete normalized.requiredEvidence

  return normalized
}

function isReadOnlyRemediationPlanItem(item: DispatchPlanItem): boolean {
  if (item.taskKind && item.taskKind !== 'code' && item.taskKind !== 'test') return true
  const taskText = item.task.toLowerCase()
  const hasReadOnlyIntent =
    /\b(?:inspect|investigate|review|troubleshoot|diagnos[ei]s|analy[sz]e|summari[sz]e|validate|check)\b/i.test(
      item.task,
    )
  const saysNoWrites =
    /\b(?:do not|don't|without)\s+(?:modify|write|change|edit|create)\b/i.test(item.task) ||
    /\b(?:read-only|read only|no workspace changes?|no file changes?)\b/i.test(taskText)
  const expectedNoWorkspaceChanges = (item.expectedWorkspaceChanges ?? []).some((change) =>
    /\b(?:no|none|without)\b/i.test(change) &&
    /\b(?:workspace|file|source|code)?\s*changes?\b/i.test(change),
  )

  return hasReadOnlyIntent && (saysNoWrites || expectedNoWorkspaceChanges)
}

function compileAndValidateDispatchPlan(
  plan: DispatchPlanItem[],
  availableAgents: readonly { id: string }[],
  orchestratorAgentId: string,
  resolvedExternalTasks: readonly DispatchPlanItem[] = [],
): DispatchPlanItem[] {
  const compiled = compileDispatchPlan(plan)
  validateDispatchPlan(compiled.plan, availableAgents, orchestratorAgentId, resolvedExternalTasks)
  return compiled.plan
}

function toReplanViews(
  planById: Map<string, DispatchPlanItem>,
  results: Map<string, DispatchTaskResult>,
): ReplanTaskView[] {
  const views: ReplanTaskView[] = []
  for (const [taskId, item] of planById) {
    const r = results.get(taskId)
    views.push({ taskId, agentId: item.agentId, status: r?.status ?? 'skipped', error: r?.error })
  }
  return views
}

function toReplanConflicts(conflicts: FileWriteConflict[]): ReplanConflictView[] {
  return conflicts.map((c) => ({ path: c.path, taskIds: c.contributors.map((w) => w.taskId) }))
}

function mergeExternalPlanItems(
  externalItems: readonly DispatchPlanItem[],
  currentPlan: readonly DispatchPlanItem[],
): DispatchPlanItem[] {
  const byId = new Map<string, DispatchPlanItem>()
  for (const item of externalItems) byId.set(item.id, item)
  for (const item of currentPlan) byId.set(item.id, item)
  return [...byId.values()]
}

async function ensureQueuedDispatchTasks(
  plan: DispatchPlanItem[],
  ctx: DagContext,
): Promise<{
  dispatchTaskRowIds: Map<string, string>
  taskEvents: Extract<StreamEvent, { type: 'task.event' }>['event'][]
  queuedTasks: Array<{ dispatchTaskRowId: string; taskId: string }>
}> {
  return db.transaction((tx) => {
    const dispatchTaskRowIds = new Map<string, string>()
    const taskEvents: Extract<StreamEvent, { type: 'task.event' }>['event'][] = []
    const queuedTasks: Array<{ dispatchTaskRowId: string; taskId: string }> = []
    const now = Date.now()

    for (const task of plan) {
      const existing = tx
        .select()
        .from(schema.dispatchTasks)
        .where(and(eq(schema.dispatchTasks.parentRunId, ctx.parentRunId), eq(schema.dispatchTasks.taskId, task.id)))
        .get()
      if (existing) {
        dispatchTaskRowIds.set(task.id, existing.id)
        continue
      }

      const dispatchTaskRowId = newId('dtask')
      tx
        .insert(schema.dispatchTasks)
        .values({
          id: dispatchTaskRowId,
          conversationId: ctx.conversationId,
          parentRunId: ctx.parentRunId,
          taskId: task.id,
          agentId: task.agentId,
          planItem: task,
          currentState: 'queued',
          stateVersion: 0,
          lastEventSequence: 0,
          createdAt: now,
          updatedAt: now,
        })
        .run()

      const event = appendTaskEventInTransaction(tx, {
        dispatchTaskRowId,
        type: 'task_created',
        payload: { task },
        actorType: 'orchestrator',
        idempotencyKey: `${ctx.parentRunId}:${task.id}:task_created`,
      })
      dispatchTaskRowIds.set(task.id, dispatchTaskRowId)
      taskEvents.push(event)
      queuedTasks.push({ dispatchTaskRowId, taskId: task.id })
    }

    return { dispatchTaskRowIds, taskEvents, queuedTasks }
  })
}

async function executeDag(
  plan: DispatchPlanItem[],
  ctx: DagContext,
): Promise<{ results: Map<string, DispatchTaskResult>; conflicts: FileWriteConflict[] }> {
  const dispatchSetup = await ensureQueuedDispatchTasks(plan, ctx)
  const dagCtx: DagContext = {
    ...ctx,
    dispatchTaskRowIds: dispatchSetup.dispatchTaskRowIds,
  }
  publishTaskEvents(dispatchSetup.taskEvents)
  for (const queued of dispatchSetup.queuedTasks) {
    publish({
      type: 'dispatch.task_queued',
      conversationId: ctx.conversationId,
      timestamp: Date.now(),
      dispatchTaskRowId: queued.dispatchTaskRowId,
      taskId: queued.taskId,
    })
  }

  const currentTaskIds = new Set(plan.map((t) => t.id))
  const results = new Map<string, DispatchTaskResult>(
    [...(dagCtx.seedResults ?? new Map<string, DispatchTaskResult>())].filter(
      ([taskId]) => !currentTaskIds.has(taskId),
    ),
  )
  const remaining = new Set(plan.map((t) => t.id))
  const conflicts: FileWriteConflict[] = []
  const planContext = mergeExternalPlanItems(ctx.externalPlanItems ?? [], plan)

  while (remaining.size > 0) {
    if (dagCtx.signal.aborted) {
      markRemainingTasksAborted(plan, remaining, results, dagCtx)
      throw new Error('Orchestrator run aborted')
    }

    for (const task of plan) {
      if (!remaining.has(task.id)) continue
      const blockers = (task.dependsOn ?? []).flatMap((dep) => {
        const result = results.get(dep)
        return result && result.status !== 'complete' ? [{ taskId: dep, result }] : []
      })
      if (blockers.length === 0) continue

      const result = skippedTaskResult(task, blockers)
      results.set(task.id, result)
      remaining.delete(task.id)
      publishDispatchEnd(dagCtx, task.id, result)
    }

    if (remaining.size === 0) break

    const ready = plan.filter(
      (t) =>
        remaining.has(t.id) &&
        (t.dependsOn ?? []).every((d) => results.get(d)?.status === 'complete'),
    )
    if (ready.length === 0) {
      throw new Error('Circular dependency or unresolved task in plan')
    }

    const wave = await Promise.all(ready.map((t) => runChildTask(t, results, planContext, dagCtx)))
    for (let i = 0; i < ready.length; i++) {
      results.set(ready[i].id, wave[i])
      remaining.delete(ready[i].id)
    }

    if (ready.length > 1) {
      const runWrites: RunFileWrites[] = []
      for (let i = 0; i < ready.length; i++) {
        const childRunIds = getDispatchResultRunIds(wave[i])
        if (childRunIds.length === 0) continue
        runWrites.push({
          taskId: ready[i].id,
          agentId: ready[i].agentId,
          runId: childRunIds[childRunIds.length - 1],
          writes: mergeFileWrites(childRunIds),
          bashWrites: mergeBashFileWrites(childRunIds),
        })
      }
      conflicts.push(...detectWaveConflicts(runWrites))
    }
  }

  for (const [taskId, r] of results) {
    if (!currentTaskIds.has(taskId)) continue
    for (const childRunId of getDispatchResultRunIds(r)) {
      clearFileWrites(childRunId)
      clearRunToolEvidence(childRunId)
    }
  }

  return {
    results: new Map([...results].filter(([taskId]) => currentTaskIds.has(taskId))),
    conflicts,
  }
}

function getDispatchResultRunIds(result: DispatchTaskResult): string[] {
  if (result.runIds && result.runIds.length > 0) return result.runIds
  return result.runId ? [result.runId] : []
}

function mergeFileWrites(runIds: string[]): Map<string, string> {
  const merged = new Map<string, string>()
  for (const runId of runIds) {
    for (const [path, hash] of getFileWrites(runId)) {
      merged.set(path, hash)
    }
  }
  return merged
}

function mergeBashFileWrites(runIds: string[]): Map<string, string> {
  const merged = new Map<string, string>()
  for (const runId of runIds) {
    for (const [path, hash] of getBashFileWrites(runId)) {
      merged.set(path, hash)
    }
  }
  return merged
}

async function runChildTask(
  task: DispatchPlanItem,
  upstream: Map<string, DispatchTaskResult>,
  plan: DispatchPlanItem[],
  ctx: DagContext,
): Promise<DispatchTaskResult> {
  const resolvedInputs = resolveTaskInputs(task, upstream, plan)
  const missingRequiredInputs = resolvedInputs.filter(
    (entry) => entry.missing && entry.input.required !== false,
  )
  if (missingRequiredInputs.length > 0) {
    const result = skippedMissingInputsTaskResult(task, missingRequiredInputs)
    publishDispatchEnd(ctx, task.id, result)
    return result
  }

  let release: (() => void) | null = null
  try {
    release = await subAgentRunSemaphore.acquire(ctx.signal)
  } catch {
    const result = abortedBeforeStartTaskResult(task, 'Aborted while waiting for sub-agent concurrency slot')
    publishDispatchEnd(ctx, task.id, result)
    return result
  }

  try {
    const dispatchTaskRowId = ctx.dispatchTaskRowIds?.get(task.id)
    if (dispatchTaskRowId) {
      const claimed = await claimQueuedDispatchTask(dispatchTaskRowId)
      if (claimed) publishTaskEvents([claimed.event])
    }

    const basePrompt = await buildSubAgentPromptV2(
      task,
      upstream,
      ctx.conversationId,
      plan,
      resolvedInputs,
      ctx.workspace,
    )

    let continuationContext: string | null = null
    let lastEvaluation: ChildAttemptEvaluation | null = null
    const aggregate: RunExecutionResult = emptyRunExecutionResult()
    const aggregateEvidence: RunToolEvidence = { fileWrites: [], commands: [] }
    const attemptRunIds: string[] = []

    for (let attempt = 1; attempt <= MAX_CHILD_TASK_ATTEMPTS; attempt++) {
      if (ctx.signal.aborted) {
        const result = abortedBeforeStartTaskResult(task, 'Aborted before sub-agent run started')
        publishDispatchEnd(ctx, task.id, result)
        return mergeAttemptAggregate(result, aggregate)
      }

      const prompt = continuationContext
        ? buildContinuationPrompt(basePrompt, task, attempt, continuationContext)
        : basePrompt
      const attemptEvaluation = await runChildTaskAttempt(
        task,
        prompt,
        ctx,
        attempt === 1 ? dispatchTaskRowId : undefined,
      )
      if (attemptEvaluation.rawResult.runId) attemptRunIds.push(attemptEvaluation.rawResult.runId)
      mergeRunExecutionResult(aggregate, attemptEvaluation.rawResult)
      mergeRunToolEvidence(aggregateEvidence, attemptEvaluation.evidence)
      const evaluatedResult = evaluateChildTaskResult(
        task,
        attemptEvaluation.rawResult,
        aggregateEvidence,
      )
      let currentEvaluation: ChildAttemptEvaluation = {
        ...attemptEvaluation,
        result: { ...evaluatedResult, runIds: [...attemptRunIds] },
        evidence: cloneRunToolEvidence(aggregateEvidence),
      }

      if (currentEvaluation.result.status === 'complete') {
        const projectArtifactId = await maybeCreateProjectArtifact({
          evidence: aggregateEvidence,
          conversationId: ctx.conversationId,
          agentId: task.agentId,
          taskId: task.id,
          result: currentEvaluation.result,
        })
        const resultWithProject = bindProjectExpectedOutput(
          task,
          currentEvaluation.result,
          projectArtifactId,
        )
        const outputEvaluation = evaluateRequiredProjectOutputs(task, resultWithProject)
        currentEvaluation = {
          ...currentEvaluation,
          result: outputEvaluation.ok
            ? resultWithProject
            : { ...resultWithProject, status: 'failed', error: outputEvaluation.error },
        }
      }

      lastEvaluation = currentEvaluation

      if (currentEvaluation.result.status === 'complete') {
        publishDispatchEnd(ctx, task.id, currentEvaluation.result)
        if (dispatchTaskRowId && currentEvaluation.result.taskStatusReport?.type !== 'handoff_requested') {
          await appendAndPublishTaskEvent({
            dispatchTaskRowId,
            toState: 'completed',
            type: 'task_completed',
            payload: {
              summary: currentEvaluation.result.taskReport?.summary ?? 'Task completed',
              evidenceCount: aggregateEvidence.fileWrites.length + aggregateEvidence.commands.length,
            },
            actorType: 'system',
          })
        }
        return mergeAttemptAggregate(currentEvaluation.result, aggregate)
      }

      if (
        currentEvaluation.result.status === 'aborted' ||
        currentEvaluation.result.taskReport?.status === 'blocked'
      ) {
        publishDispatchEnd(ctx, task.id, currentEvaluation.result)
        return mergeAttemptAggregate(currentEvaluation.result, aggregate)
      }

      continuationContext = buildTaskContinuationContext(
        task,
        currentEvaluation,
        attempt,
        MAX_CHILD_TASK_ATTEMPTS,
      )
    }

    const result =
      lastEvaluation?.result ??
      abortedBeforeStartTaskResult(task, 'No child task attempt was executed')
    const exhausted: DispatchTaskResult = {
      ...result,
      status: result.status === 'complete' ? 'complete' : 'failed',
      error:
        result.status === 'complete'
          ? result.error
          : `Task "${task.id}" did not satisfy completion gates after ${MAX_CHILD_TASK_ATTEMPTS} attempt(s). Last error: ${result.error ?? 'unknown error'}`,
      runIds: [...attemptRunIds],
    }
    const exhaustedDispatchTaskRowId = ctx.dispatchTaskRowIds?.get(task.id)
    if (exhaustedDispatchTaskRowId && exhausted.status !== 'complete') {
      await appendAndPublishTaskEvent({
        dispatchTaskRowId: exhaustedDispatchTaskRowId,
        toState: 'failed',
        type: 'task_failed',
        payload: { reason: exhausted.error ?? 'Task failed after retry exhaustion' },
        actorType: 'system',
      })
    }
    publishDispatchEnd(ctx, task.id, exhausted)

    return mergeAttemptAggregate(exhausted, aggregate)
  } finally {
    release?.()
  }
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

async function runChildTaskAttempt(
  task: DispatchPlanItem,
  prompt: string,
  ctx: DagContext,
  dispatchTaskRowId?: string,
): Promise<ChildAttemptEvaluation> {
  const childTaskContext: ChildTaskContext | undefined = dispatchTaskRowId
    ? {
        conversationId: ctx.conversationId,
        parentRunId: ctx.parentRunId,
        childRunId: '',
        taskId: task.id,
        agentId: task.agentId,
        lineage: [],
        handoffDepth: 0,
        workspaceId: ctx.workspace.id,
        currentBlockers: [],
        autoDispatchEnabled: true,
        allowedAutoDispatchKinds: ['read_only', 'artifact_only'],
        maxHandoffDepth: 3,
        agents: ctx.agents,
      }
    : undefined
  const { runId: childRunId, promise } = ctx.services.spawnRun({
    agentId: task.agentId,
    conversationId: ctx.conversationId,
    triggerMessageId: ctx.triggerMessageId,
    parentRunId: ctx.parentRunId,
    overridePrompt: prompt,
    requireTaskReport: true,
    parentSignal: ctx.signal,
    ...(dispatchTaskRowId && childTaskContext ? { dispatchTaskRowId, childTaskContext } : {}),
  })
  if (childTaskContext) childTaskContext.childRunId = childRunId

  if (dispatchTaskRowId) {
    const startedEvent = await appendTaskEvent({
      dispatchTaskRowId,
      toState: 'running',
      type: 'task_started',
      payload: { childRunId },
      actorType: 'system',
    })
    publishTaskEvents([startedEvent])
  }

  publish({
    type: 'dispatch.start',
    conversationId: ctx.conversationId,
    timestamp: Date.now(),
    parentRunId: ctx.parentRunId,
    childRunId,
    taskId: task.id,
    agentId: task.agentId,
  })

  const raw = await promise
  const normalizedRaw = normalizeStatusControlledDispatchResult(raw)
  if (dispatchTaskRowId && raw.taskReport) {
    const currentTask = await db.query.dispatchTasks.findFirst({
      where: eq(schema.dispatchTasks.id, dispatchTaskRowId),
    })
    await appendAndPublishTaskEvent({
      dispatchTaskRowId,
      ...(currentTask?.currentState === 'running' ? { toState: 'verifying' as const } : {}),
      type: 'result_submitted',
      payload: raw.taskReport,
      actorType: 'agent',
      actorId: task.agentId,
    })
    await appendAndPublishTaskEvent({
      dispatchTaskRowId,
      type: 'verification_started',
      payload: { requiredCommands: task.requiredCommands?.length ?? 0 },
      actorType: 'system',
    })
  }
  const verificationResults =
    normalizedRaw.status === 'aborted'
      ? []
      : await runRequiredCommands(task, childRunId, ctx)
  const evidence = getRunToolEvidence(childRunId)
  const result =
    normalizedRaw.taskStatusReport?.type === 'handoff_requested'
      ? normalizedRaw
      : evaluateChildTaskResult(task, normalizedRaw, evidence)
  return { rawResult: normalizedRaw, result, evidence, verificationResults }
}

function normalizeStatusControlledDispatchResult(result: DispatchTaskResult | RunResult): DispatchTaskResult {
  if (result.taskStatusReport?.type === 'blocked') {
    return {
      ...result,
      status: 'failed',
      error: result.taskStatusReport.summary,
      taskReport: {
        status: 'blocked',
        summary: result.taskStatusReport.summary,
        blockers: result.taskStatusReport.blockers,
      },
    }
  }

  if (result.taskStatusReport?.type === 'handoff_requested') {
    return {
      ...result,
      status: 'complete',
      error: undefined,
      taskReport: {
        status: 'complete',
        summary: result.taskStatusReport.summary,
      },
    }
  }

  return result as DispatchTaskResult
}

function evaluateChildTaskResult(
  task: DispatchPlanItem,
  result: DispatchTaskResult,
  evidence: RunToolEvidence = { fileWrites: [], commands: [] },
): DispatchTaskResult {
  if (result.status !== 'complete') {
    return result
  }

  const outputArtifacts = bindImplicitSingleOutput(task, result)
  const reportEvaluation = evaluateTaskResultReport(task, result.taskReport, evidence)
  if (!reportEvaluation.ok) {
    return {
      ...result,
      outputArtifacts,
      status: 'failed',
      error: reportEvaluation.error,
    }
  }

  return { ...result, outputArtifacts }
}

function mergeRunExecutionResult(target: RunExecutionResult, source: RunExecutionResult): void {
  target.artifactIds.push(...source.artifactIds)
  target.outputMessageIds.push(...source.outputMessageIds)
  Object.assign(target.outputArtifacts, source.outputArtifacts)
  if (source.taskReport) target.taskReport = source.taskReport
}

function mergeRunToolEvidence(target: RunToolEvidence, source: RunToolEvidence): void {
  target.fileWrites.push(...source.fileWrites)
  target.commands.push(...source.commands)
}

function cloneRunToolEvidence(source: RunToolEvidence): RunToolEvidence {
  return {
    fileWrites: [...source.fileWrites],
    commands: [...source.commands],
  }
}

function mergeAttemptAggregate(
  result: DispatchTaskResult,
  aggregate: RunExecutionResult,
): DispatchTaskResult {
  const artifactIds = mergeUnique([...aggregate.artifactIds, ...result.artifactIds])
  return {
    ...result,
    runIds: result.runIds,
    artifactIds,
    outputMessageIds: [...aggregate.outputMessageIds],
    outputArtifacts: { ...aggregate.outputArtifacts, ...result.outputArtifacts },
  }
}

function mergeUnique(values: string[]): string[] {
  return [...new Set(values)]
}

async function runRequiredCommands(
  task: DispatchPlanItem,
  runId: string,
  ctx: DagContext,
): Promise<VerificationCommandResult[]> {
  if (!task.requiredCommands || task.requiredCommands.length === 0) return []

  const workspace = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.conversationId, ctx.conversationId),
  })
  if (!workspace) {
    return [
      {
        command: '(required commands)',
        exitCode: null,
        timedOut: false,
        ok: false,
        error: 'Workspace not found',
      },
    ]
  }

  const results: VerificationCommandResult[] = []
  for (const required of task.requiredCommands) {
    const expanded = expandRequiredCommand(required)
    const commandResults: VerificationCommandResult[] = []

    let prepare: { command: string; cwd?: string } | null
    try {
      prepare = expanded.commands.some((command) => /\b(?:pnpm|npm|yarn)\s+install\b/i.test(command))
        ? null
        : buildPrepareCommand(workspace, expanded.cwd)
    } catch (err) {
      const prepareResult: VerificationCommandResult = {
        command: 'prepare workspace',
        cwd: expanded.cwd,
        exitCode: null,
        timedOut: false,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        prepare: true,
      }
      results.push(prepareResult)
      continue
    }
    if (prepare) {
      const prepareResult = await runSupervisorCommand(
        {
          command: prepare.command,
          cwd: prepare.cwd,
          timeoutMs: DEFAULT_PREPARE_TIMEOUT_MS,
        },
        task,
        runId,
        ctx,
        true,
      )
      results.push(prepareResult)
      commandResults.push(prepareResult)
      if (!prepareResult.ok) continue
    }

    for (const command of expanded.commands) {
      const commandResult = await runSupervisorCommand(
        {
          command,
          cwd: expanded.cwd,
          timeoutMs: required.timeoutMs ?? DEFAULT_VERIFICATION_TIMEOUT_MS,
        },
        task,
        runId,
        ctx,
        false,
      )
      results.push(commandResult)
      commandResults.push(commandResult)
      if (!commandResult.ok) break
    }

    const failed = commandResults.find((result) => !result.ok)
    const cwd = commandResults[0]?.cwd ?? required.cwd
    recordRunCommand(runId, {
      command: required.command,
      cwd: cwd ?? getEffectiveCwd(workspace),
      exitCode: failed ? (failed.exitCode ?? null) : 0,
      timedOut: failed?.timedOut ?? false,
      isError: Boolean(failed),
      ...(failed?.error ? { error: failed.error } : {}),
    })
  }

  return results
}

async function runSupervisorCommand(
  command: { command: string; cwd?: string; timeoutMs?: number },
  task: DispatchPlanItem,
  runId: string,
  ctx: DagContext,
  prepare: boolean,
): Promise<VerificationCommandResult> {
  const result = await executeBashCommand(
    { ...command, evidenceKind: prepare ? 'prepare' : 'verification' },
    {
      conversationId: ctx.conversationId,
      workspacePath: '',
      agentId: task.agentId,
      runId,
      abortSignal: ctx.signal,
    },
  )

  if (!result.ok) {
    return {
      command: command.command,
      cwd: command.cwd,
      exitCode: null,
      timedOut: false,
      ok: false,
      error: result.error,
      ...(prepare ? { prepare: true } : {}),
    }
  }

  const value = result.value as {
    command?: unknown
    cwd?: unknown
    exitCode?: unknown
    timedOut?: unknown
    output?: unknown
  }
  const exitCode = typeof value.exitCode === 'number' ? value.exitCode : null
  const timedOut = value.timedOut === true
  return {
    command: typeof value.command === 'string' ? value.command : command.command,
    cwd: typeof value.cwd === 'string' ? value.cwd : command.cwd,
    exitCode,
    timedOut,
    ok: exitCode === 0 && !timedOut,
    output: typeof value.output === 'string' ? value.output : undefined,
    ...(prepare ? { prepare: true } : {}),
  }
}

function expandRequiredCommand(required: NonNullable<DispatchPlanItem['requiredCommands']>[number]): {
  cwd?: string
  commands: string[]
} {
  let cwd = required.cwd
  let command = required.command.trim()
  const cdMatch = command.match(/^cd\s+("?[^"&;]+"?)\s*&&\s*(.+)$/i)
  if (cdMatch && !cwd) {
    cwd = cdMatch[1].replace(/^"|"$/g, '')
    command = cdMatch[2].trim()
  }
  return {
    cwd,
    commands: command
      .split(/\s+&&\s+/)
      .map((part) => part.trim())
      .filter(Boolean),
  }
}

function buildPrepareCommand(
  workspace: WorkspaceRow,
  cwd: string | undefined,
): { command: string; cwd?: string } | null {
  const cwdAbs = cwd ? assertPathWithinWorkspace(workspace, cwd) : getEffectiveCwd(workspace)
  if (!existsSync(path.join(cwdAbs, 'package.json'))) return null
  if (existsSync(path.join(cwdAbs, 'node_modules'))) return null
  return { command: 'pnpm install', ...(cwd ? { cwd } : {}) }
}

export function buildContinuationPrompt(
  basePrompt: string,
  task: DispatchPlanItem,
  attempt: number,
  continuationContext: string,
): string {
  return [
    basePrompt,
    '',
    '<continuation>',
    `You are continuing the same dispatched task "${task.id}". This is attempt ${attempt}/${MAX_CHILD_TASK_ATTEMPTS}.`,
    'Do not restart from scratch if useful files already exist. Inspect the workspace, fix the missing or failing parts, run the relevant verification, and then call report_task_result.',
    continuationContext,
    '</continuation>',
  ].join('\n')
}

export function buildTaskContinuationContext(
  task: DispatchPlanItem,
  evaluation: ChildAttemptEvaluation,
  attempt: number,
  maxAttempts: number,
): string {
  const lines = [
    '<previous_attempt>',
    `  <attempt>${attempt}/${maxAttempts}</attempt>`,
    `  <status>${evaluation.result.status}</status>`,
  ]
  if (evaluation.result.error) {
    lines.push(`  <error>${escapeXml(evaluation.result.error)}</error>`)
  }
  if (!evaluation.result.taskReport) {
    lines.push('  <missing_report>true</missing_report>')
  }
  if ((task.targetPaths ?? []).length > 0) {
    lines.push('  <target_paths>')
    for (const targetPath of task.targetPaths ?? []) {
      lines.push(`    <path>${escapeXml(targetPath)}</path>`)
    }
    lines.push('  </target_paths>')
  }
  if (evaluation.verificationResults.length > 0) {
    lines.push('  <verification_results>')
    for (const result of evaluation.verificationResults) {
      lines.push(
        `    <command text=${JSON.stringify(result.command)} ok="${result.ok}" exitCode="${result.exitCode ?? ''}" timedOut="${result.timedOut}"${result.prepare ? ' prepare="true"' : ''}>`,
      )
      if (result.cwd) lines.push(`      <cwd>${escapeXml(result.cwd)}</cwd>`)
      if (result.error) lines.push(`      <error>${escapeXml(result.error)}</error>`)
      if (result.output) lines.push(`      <output>${escapeXml(result.output.slice(-4000))}</output>`)
      lines.push('    </command>')
    }
    lines.push('  </verification_results>')
  }
  lines.push('</previous_attempt>')
  return lines.join('\n')
}

function bindImplicitSingleOutput(
  task: DispatchPlanItem,
  result: DispatchTaskResult,
): Record<string, string> {
  const outputArtifacts = { ...result.outputArtifacts }
  const requiredOutputs = getRequiredExpectedOutputs(task)
  if (requiredOutputs.length !== 1 || result.artifactIds.length !== 1) {
    return outputArtifacts
  }

  const outputId = requiredOutputs[0].id
  if (outputArtifacts[outputId]) return outputArtifacts
  if (Object.values(outputArtifacts).includes(result.artifactIds[0])) return outputArtifacts
  outputArtifacts[outputId] = result.artifactIds[0]
  return outputArtifacts
}

function bindProjectExpectedOutput(
  task: DispatchPlanItem,
  result: DispatchTaskResult,
  projectArtifactId: string | null,
): DispatchTaskResult {
  if (!projectArtifactId) return result
  const projectOutputs = getRequiredExpectedOutputs(task).filter((output) => output.type === 'project')
  if (projectOutputs.length === 0) return result

  const outputArtifacts = { ...result.outputArtifacts }
  for (const output of projectOutputs) {
    outputArtifacts[output.id] ??= projectArtifactId
  }
  return { ...result, outputArtifacts }
}

function evaluateRequiredProjectOutputs(
  task: DispatchPlanItem,
  result: DispatchTaskResult,
): { ok: boolean; error?: string } {
  const missing = getRequiredExpectedOutputs(task)
    .filter((output) => output.type === 'project')
    .filter((output) => !result.outputArtifacts[output.id])
  if (missing.length === 0) return { ok: true }
  return {
    ok: false,
    error: `Task "${task.id}" is missing required project output: ${missing
      .map((output) => output.id)
      .join(', ')}`,
  }
}

function resolveTaskInputs(
  task: DispatchPlanItem,
  upstream: Map<string, DispatchTaskResult>,
  plan: DispatchPlanItem[],
): ResolvedTaskInput[] {
  const taskById = new Map(plan.map((item) => [item.id, item]))
  return (task.inputs ?? []).map((input) => {
    const upstreamTask = taskById.get(input.fromTaskId)
    const expectedOutput = upstreamTask?.expectedOutputs?.find(
      (output) => output.id === input.outputId,
    )
    const artifactId = upstream.get(input.fromTaskId)?.outputArtifacts[input.outputId] ?? null
    return {
      input,
      type: expectedOutput?.type ?? null,
      artifactId,
      missing: !artifactId,
    }
  })
}

function skippedMissingInputsTaskResult(
  task: DispatchPlanItem,
  missingInputs: ResolvedTaskInput[],
): DispatchTaskResult {
  const missingText = missingInputs
    .map(({ input }) => `${input.fromTaskId}.${input.outputId}`)
    .join(', ')
  return {
    runId: null,
    status: 'skipped',
    error: `Skipped because required input artifact(s) were missing for task "${task.id}": ${missingText}`,
    artifactIds: [],
    outputMessageIds: [],
    outputArtifacts: {},
  }
}

function skippedTaskResult(
  task: DispatchPlanItem,
  blockers: BlockedDependency[],
): DispatchTaskResult {
  const blockerText = blockers
    .map(({ taskId, result }) => `${taskId}:${result.status}`)
    .join(', ')
  return {
    runId: null,
    status: 'skipped',
    error: `Skipped because upstream task(s) did not complete for task "${task.id}": ${blockerText}`,
    artifactIds: [],
    outputMessageIds: [],
    outputArtifacts: {},
  }
}

function markRemainingTasksAborted(
  plan: DispatchPlanItem[],
  remaining: Set<string>,
  results: Map<string, DispatchTaskResult>,
  ctx: DagContext,
): void {
  for (const task of plan) {
    if (!remaining.has(task.id)) continue
    const result: DispatchTaskResult = {
      runId: null,
      status: 'aborted',
      error: `Aborted before task "${task.id}" started`,
      artifactIds: [],
      outputMessageIds: [],
      outputArtifacts: {},
    }
    results.set(task.id, result)
    remaining.delete(task.id)
    publishDispatchEnd(ctx, task.id, result)
  }
}

function abortedBeforeStartTaskResult(task: DispatchPlanItem, error: string): DispatchTaskResult {
  return {
    runId: null,
    status: 'aborted',
    error: `${error} for task "${task.id}"`,
    artifactIds: [],
    outputMessageIds: [],
    outputArtifacts: {},
  }
}

function publishDispatchEnd(
  ctx: DagContext,
  taskId: string,
  result: DispatchTaskResult,
): void {
  publish({
    type: 'dispatch.end',
    conversationId: ctx.conversationId,
    timestamp: Date.now(),
    parentRunId: ctx.parentRunId,
    childRunId: result.runId ?? undefined,
    taskId,
    status: result.status,
    error: result.error,
  })
}

async function waitForDispatchPlanReview(args: {
  conversationId: string
  agentId: string
  runId: string
  plan: DispatchPlanItem[]
  availableAgents: readonly { id: string }[]
  orchestratorAgentId: string
  resolvedExternalTasks: readonly DispatchPlanItem[]
  signal: AbortSignal
}): Promise<PlanReviewOutcome> {
  const pending = pendingDispatchPlans.register({
    conversationId: args.conversationId,
    agentId: args.agentId,
    runId: args.runId,
    plan: args.plan,
    validator: (candidatePlan) =>
      compileAndValidateDispatchPlan(
        candidatePlan,
        args.availableAgents,
        args.orchestratorAgentId,
        args.resolvedExternalTasks,
      ),
  })

  return new Promise((resolve) => {
    let settled = false
    const finish = (outcome: PlanReviewOutcome) => {
      if (settled) return
      settled = true
      args.signal.removeEventListener('abort', onAbort)
      resolve(outcome)
    }
    const onAbort = () => {
      pendingDispatchPlans.cancel(pending.id)
    }

    pendingDispatchPlans.attachResolver(pending.id, finish)
    if (args.signal.aborted) {
      pendingDispatchPlans.cancel(pending.id)
      return
    }
    args.signal.addEventListener('abort', onAbort, { once: true })
  })
}
