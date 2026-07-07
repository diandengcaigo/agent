import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRow, DispatchTaskRow } from '@/db/schema'
import type { MessagePart, StreamEvent } from '@/shared/types'

import { newArtifactId } from './ids'
import { broadcastToMatchingChannels } from './notify-service'
import { buildProjectFiles } from './project-artifact'
import { generateRetro } from './retro-service'
import { getEffectiveCwd } from './workspace-utils'
import type { RunArgs, RunExecutionResult, RunResult } from './agent-runner-types'

import { eventBus } from './event-bus'

export class RunServiceError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message)
    this.name = 'RunServiceError'
  }
}

// ─── Event publish helper ───────────────────────────────────
function publish(event: StreamEvent): void {
  eventBus.publish(event)
}

// ─── Run Lifecycle ──────────────────────────────────────────

/**
 * Create a new agent_runs row in the database.
 */
export async function createRun(runId: string, args: RunArgs, agentId: string): Promise<void> {
  await db.insert(schema.agentRuns).values({
    id: runId,
    conversationId: args.conversationId,
    agentId,
    triggerMessageId: args.triggerMessageId,
    status: 'created',
    parentRunId: args.parentRunId,
    startedAt: Date.now(),
  })
}

/**
 * Fetch a run from the database by id.
 */
export async function getRun(runId: string): Promise<{
  id: string
  status: string
  triggerMessageId: string | null
  conversationId: string
  agentId: string
} | null> {
  const run = await db.query.agentRuns.findFirst({
    where: eq(schema.agentRuns.id, runId),
  })
  if (!run) return null
  return {
    id: run.id,
    status: run.status,
    triggerMessageId: run.triggerMessageId,
    conversationId: run.conversationId,
    agentId: run.agentId,
  }
}

/**
 * Publish the run.start event.
 */
export function publishRunStart(
  runId: string,
  args: RunArgs,
  agentId: string,
): void {
  publish({
    type: 'run.start',
    conversationId: args.conversationId,
    timestamp: Date.now(),
    runId,
    agentId,
    triggerMessageId: args.triggerMessageId,
    parentRunId: args.parentRunId,
  })
}

/**
 * Publish the run.end event.
 */
export function publishRunEnd(
  runId: string,
  args: RunArgs,
  status: 'complete' | 'failed' | 'aborted' | 'cancelled' | 'finalized',
  error: string | undefined,
): void {
  publish({
    type: 'run.end',
    conversationId: args.conversationId,
    timestamp: Date.now(),
    runId,
    status: status as 'complete' | 'aborted' | 'failed',
    error,
  })
}

/**
 * Finalize a run: update DB row, handle error visualization, trigger retro, broadcast.
 * Returns the RunResult to return to the caller.
 */
export async function finalizeRun(
  runId: string,
  args: RunArgs,
  status: 'complete' | 'failed' | 'aborted' | 'cancelled' | 'finalized',
  result: RunExecutionResult,
  error?: string,
): Promise<RunResult> {
  const finishedAt = Date.now()

  if (status === 'failed' || status === 'aborted' || status === 'cancelled') {
    await persistUnresolvedToolFailures(runId, args.conversationId, status, error, finishedAt)
  }

  await db
    .update(schema.agentRuns)
    .set({ status, finishedAt, error: error ?? null })
    .where(eq(schema.agentRuns.id, runId))

  await db
    .update(schema.messages)
    .set({
      status:
        status === 'complete' || status === 'finalized'
          ? 'complete'
          : status === 'aborted' || status === 'cancelled'
            ? 'aborted'
            : 'error',
    })
    .where(and(eq(schema.messages.runId, runId), eq(schema.messages.status, 'streaming')))

  // 失败 / 中止 / 取消时把错误信息暴露给用户
  if (status === 'failed' || status === 'aborted' || status === 'cancelled') {
    await emitErrorVisualisation(runId, args, status, error, result.outputMessageIds)
  }

  await db
    .update(schema.conversations)
    .set({ updatedAt: finishedAt })
    .where(eq(schema.conversations.id, args.conversationId))

  publishRunEnd(runId, args, status, error)

  // Phase 1: trigger retro on completion (also for finalized runs)
  if (status === 'complete' || status === 'finalized') {
    void triggerRetroForRun(args.conversationId).catch((err) => {
      console.warn('[run-service] retro trigger failed', err)
    })
    // Phase 5: notify completion
    void broadcastToMatchingChannels(
      ['run.complete'],
      { title: 'Agent 运行完成', body: `会话 ${args.conversationId} 运行完成`, conversationId: args.conversationId, runId },
    ).catch(() => undefined)
  }

  if (status === 'failed' || status === 'aborted' || status === 'cancelled') {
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

/**
 * Convenience: finalize a run as 'complete'.
 */
export async function completeRun(
  runId: string,
  args: RunArgs,
  result: RunExecutionResult,
): Promise<RunResult> {
  return finalizeRun(runId, args, 'complete', result)
}

/**
 * Convenience: finalize a run as 'failed' with an error message.
 */
export async function failRun(
  runId: string,
  args: RunArgs,
  error: string,
): Promise<RunResult> {
  const emptyResult: RunExecutionResult = {
    artifactIds: [],
    outputMessageIds: [],
    outputArtifacts: {},
  }
  return finalizeRun(runId, args, 'failed', emptyResult, error)
}

/**
 * Convenience: finalize a run as 'aborted'.
 */
export async function abortRun(
  runId: string,
  args: RunArgs,
  result: RunExecutionResult,
): Promise<RunResult> {
  return finalizeRun(runId, args, 'aborted', result)
}

/**
 * Pause a run: set status to 'waiting_approval' and publish run.pause event.
 */
export async function pauseRun(runId: string): Promise<void> {
  const run = await db.query.agentRuns.findFirst({
    where: eq(schema.agentRuns.id, runId),
    columns: { conversationId: true },
  })
  if (!run) throw new RunServiceError(`Run ${runId} not found`, 'RUN_NOT_FOUND')

  await db
    .update(schema.agentRuns)
    .set({ status: 'waiting_approval' })
    .where(eq(schema.agentRuns.id, runId))

  publish({
    type: 'run.pause' as const,
    conversationId: run.conversationId,
    timestamp: Date.now(),
    runId,
  } as unknown as StreamEvent)
}

/**
 * Resume a paused run: set status back to 'running' and publish run.resume event.
 */
export async function resumeRun(runId: string): Promise<void> {
  const run = await db.query.agentRuns.findFirst({
    where: eq(schema.agentRuns.id, runId),
    columns: { conversationId: true },
  })
  if (!run) throw new RunServiceError(`Run ${runId} not found`, 'RUN_NOT_FOUND')

  await db
    .update(schema.agentRuns)
    .set({ status: 'running' })
    .where(eq(schema.agentRuns.id, runId))

  publish({
    type: 'run.resume' as const,
    conversationId: run.conversationId,
    timestamp: Date.now(),
    runId,
  } as unknown as StreamEvent)
}

// ─── Private helpers ────────────────────────────────────────

/**
 * Phase 1 helper: resolve conversation's projectId and trigger retro.
 */
async function triggerRetroForRun(conversationId: string): Promise<void> {
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
    columns: { projectId: true, autoRetroEnabled: true },
  })
  if (conv?.projectId && conv.autoRetroEnabled !== false) {
    await generateRetro(conversationId, conv.projectId)
  }
}

/**
 * When a run fails/aborts, append error text to the last output message
 * or create a new error message.
 */
async function emitErrorVisualisation(
  runId: string,
  args: RunArgs,
  status: 'failed' | 'aborted' | 'cancelled',
  error: string | undefined,
  outputMessageIds: string[],
): Promise<void> {
  const errorText =
    status === 'aborted'
      ? '[已中止]'
      : status === 'cancelled'
        ? '[已取消]'
        : `[失败] ${error ?? '未知错误'}`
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

/**
 * For each message in the run that has tool_use without matching tool_result,
 * inject a synthetic error tool_result.
 */
async function persistUnresolvedToolFailures(
  runId: string,
  conversationId: string,
  status: 'failed' | 'aborted' | 'cancelled',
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
  status: 'failed' | 'aborted' | 'cancelled',
  error: string | undefined,
): string {
  if (status === 'aborted') return '工具调用未完成：本次运行已中止。'
  if (status === 'cancelled') return '工具调用未完成：本次运行已取消。'
  return error
    ? `工具调用未完成：本次运行失败。${error}`
    : '工具调用未完成：本次运行失败。'
}
