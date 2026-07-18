import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { eventBus } from '@/server/event-bus'
import type { StreamEvent } from '@/shared/types'

// ─── Types ──────────────────────────────────────────────────

export interface RunOutcome {
  /** 运行记录的 agent ID。 */
  agentId: string
  /** 本次运行使用的 skill ID（如有）。 */
  skillId: string | null
  /** 运行使用的 prompt 版本标记（由调用方传入，当前默认 null）。 */
  promptVersion: string | null
  /** 运行是否成功完成（run.end.status === 'complete'）。 */
  success: boolean
  /** 本次运行的 token 消耗量（input + output tokens）。无 usage 时为 0。 */
  tokenCost: number
  /** 用户对此 run 的评分（暂未实现，始终 null）。 */
  userRating: number | null
  /** 失败时的错误类别（从 error 信息中提取的简短类别标签）。 */
  errorCategory: string | null
  /** 事件发生的时间戳。 */
  timestamp: number
}

// ─── In-memory store ────────────────────────────────────────

const outcomes: RunOutcome[] = []

const MAX_OUTCOMES = 1000

// ─── Helpers ─────────────────────────────────────────────────

/**
 * 从 run.end 事件的 error 中提取简短的错误类别。
 * 优先匹配已知模式，否则取前 60 字符截断。
 */
function categorizeError(error: string | undefined): string | null {
  if (!error) return null
  const lower = error.toLowerCase()
  if (lower.includes('timeout') || lower.includes('timed out')) return 'timeout'
  if (lower.includes('rate limit') || lower.includes('rate_limit')) return 'rate_limit'
  if (lower.includes('token') && (lower.includes('exceed') || lower.includes('limit'))) return 'token_limit'
  if (lower.includes('abort') || lower.includes('cancelled')) return 'aborted'
  if (lower.includes('network') || lower.includes('econnrefused') || lower.includes('econnreset')) return 'network'
  if (lower.includes('auth') || lower.includes('unauthorized') || lower.includes('api key')) return 'auth'
  if (lower.includes('not found') || lower.includes('404')) return 'not_found'
  return error.length > 60 ? error.slice(0, 60) + '...' : error
}

/**
 * 从 agent_runs 行的 usage JSON 中计算 token 总消耗。
 */
function sumTokenCost(usage: unknown): number {
  if (!usage || typeof usage !== 'object') return 0
  const u = usage as Record<string, unknown>
  let total = 0
  if (typeof u.inputTokens === 'number') total += u.inputTokens
  if (typeof u.outputTokens === 'number') total += u.outputTokens
  if (typeof u.cacheCreationTokens === 'number') total += u.cacheCreationTokens
  if (typeof u.cacheReadTokens === 'number') total += u.cacheReadTokens
  return total
}

// ─── Public API ──────────────────────────────────────────────

/**
 * 记录一条 run 的 outcome。通常在监听 'run.end' 事件后调用。
 * 会从 DB 中查询 agentId 和 usage 信息。
 */
export async function recordRun(event: Extract<StreamEvent, { type: 'run.end' }>): Promise<void> {
  // 从 DB 查询 run 的 agentId 和 usage
  const run = await db.query.agentRuns.findFirst({
    where: eq(schema.agentRuns.id, event.runId),
    columns: { agentId: true, usage: true },
  })
  if (!run) return

  const outcome: RunOutcome = {
    agentId: run.agentId,
    skillId: null,            // skillId 暂不关联，后续 phase 补完
    promptVersion: null,      // promptVersion 暂不关联
    success: event.status === 'complete',
    tokenCost: sumTokenCost(run.usage),
    userRating: null,
    errorCategory: categorizeError(event.error),
    timestamp: event.timestamp,
  }

  outcomes.push(outcome)
  if (outcomes.length > MAX_OUTCOMES) {
    outcomes.splice(0, outcomes.length - MAX_OUTCOMES)
  }
}

/**
 * 查询指定 agent 最近 N 条 outcome 记录。
 */
export function getRecentOutcomes(agentId: string, windowSize: number = 10): RunOutcome[] {
  const filtered = outcomes.filter((o) => o.agentId === agentId)
  return filtered.slice(-windowSize)
}

/**
 * 查询所有 agent 最近 N 条 outcome 记录。
 */
export function getAllRecentOutcomes(windowSize: number = 10): RunOutcome[] {
  return outcomes.slice(-windowSize)
}

// ─── Lifecycle ───────────────────────────────────────────────

let initialized = false

/**
 * 初始化 outcome recorder：订阅 EventBus 的 'run.end' 事件。
 *
 * 幂等安全：多次调用不会重复订阅。
 */
export function initOutcomeRecorder(): void {
  if (initialized) return
  initialized = true

  eventBus.subscribe((event: StreamEvent) => {
    if (event.type === 'run.end') {
      // 异步记录，不阻塞事件流
      recordRun(event).catch((err) => {
        console.error('[OutcomeRecorder] recordRun error', err)
      })
    }
  })
}
