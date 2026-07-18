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

// ─── Multi-dimensional Quality Metrics ────────────────────────

/**
 * Token 效率指标。
 */
export interface TokenEfficiency {
  /** 平均 token 消耗（成功 run）。 */
  avgTokenCost: number
  /** 中位数 token 消耗。 */
  medianTokenCost: number
  /** token 消耗趋势（最近 5 条 vs 之前 5 条）：'increasing' | 'stable' | 'decreasing'。 */
  tokenTrend: 'increasing' | 'stable' | 'decreasing'
  /** 每百万 token 的成功率（成功率 / tokenCost * 1_000_000）。 */
  successPerMToken: number
}

/**
 * 用户评分趋势指标。
 */
export interface UserRatingTrend {
  /** 有评分的 run 数量。 */
  ratedCount: number
  /** 平均评分（只计算有评分的）。 */
  averageRating: number | null
  /** 评分趋势（最近 3 条评分 vs 之前 3 条）。 */
  ratingTrend: 'improving' | 'stable' | 'declining'
}

/**
 * 错误类别分布。
 */
export interface ErrorCategoryDistribution {
  /** 按错误类别分组的计数字典。 */
  distribution: Record<string, number>
  /** 最主要的错误类别（按计数）。 */
  topCategory: string | null
  /** 错误类别的多样性（不同类别的数量）。 */
  diversity: number
}

/**
 * 多维度质量报告。
 */
export interface QualityReport {
  agentId: string
  /** 报告覆盖的时间窗口大小。 */
  windowSize: number
  /** 基础统计。 */
  stats: {
    total: number
    successes: number
    failures: number
    successRate: number
  }
  /** Token 效率指标。 */
  tokenEfficiency: TokenEfficiency
  /** 用户评分趋势。 */
  userRatingTrend: UserRatingTrend
  /** 错误类别分布。 */
  errorDistribution: ErrorCategoryDistribution
  /** 总体质量评分（0-100，综合各维度）。 */
  overallQualityScore: number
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

/**
 * 计算数组中位数。
 */
function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * 判断趋势方向（比较前后两半的均值）。
 */
function computeTrend(earlier: number[], later: number[]): 'increasing' | 'stable' | 'decreasing' {
  if (earlier.length === 0 || later.length === 0) return 'stable'
  const avgEarlier = earlier.reduce((s, v) => s + v, 0) / earlier.length
  const avgLater = later.reduce((s, v) => s + v, 0) / later.length
  const diff = avgLater - avgEarlier
  // 使用相对差异 10% 作为阈值
  const threshold = Math.max(Math.abs(avgEarlier), Math.abs(avgLater)) * 0.1
  if (diff > threshold) return 'increasing'
  if (diff < -threshold) return 'decreasing'
  return 'stable'
}

/**
 * 计算评分趋势（正面方向：评分上升为 improving）。
 */
function computeRatingTrend(earlier: number[], later: number[]): 'improving' | 'stable' | 'declining' {
  if (earlier.length === 0 || later.length === 0) return 'stable'
  const avgEarlier = earlier.reduce((s, v) => s + v, 0) / earlier.length
  const avgLater = later.reduce((s, v) => s + v, 0) / later.length
  const diff = avgLater - avgEarlier
  const threshold = Math.max(Math.abs(avgEarlier), Math.abs(avgLater)) * 0.1
  if (diff > threshold) return 'improving'
  if (diff < -threshold) return 'declining'
  return 'stable'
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

/**
 * 生成指定 agent 的多维质量报告。
 *
 * 综合 token 效率、用户评分趋势、错误类别分布三个维度，
 * 返回总体质量评分 (0-100)。
 */
export function qualityReport(agentId: string, windowSize: number = 20): QualityReport {
  const runs = outcomes
    .filter((o) => o.agentId === agentId)
    .slice(-windowSize)

  const successes = runs.filter((r) => r.success)
  const failures = runs.filter((r) => !r.success)

  // 1. 基础统计
  const stats = {
    total: runs.length,
    successes: successes.length,
    failures: failures.length,
    successRate: runs.length > 0 ? successes.length / runs.length : 0,
  }

  // 2. Token 效率
  const successfulTokenCosts = successes.map((r) => r.tokenCost)
  const avgTokenCost =
    successfulTokenCosts.length > 0
      ? successfulTokenCosts.reduce((s, v) => s + v, 0) / successfulTokenCosts.length
      : 0
  const medianTokenCost = median(successfulTokenCosts)

  // Token 趋势：比较最近 5 条 vs 之前 5 条
  const recent5 = successfulTokenCosts.slice(-5)
  const earlier = successfulTokenCosts.slice(-10, -5)
  const tokenTrend = computeTrend(earlier, recent5)

  // 每百万 token 成功率
  const totalTokenCost = runs.reduce((s, r) => s + r.tokenCost, 0)
  const successPerMToken =
    totalTokenCost > 0 ? (successes.length / totalTokenCost) * 1_000_000 : 0

  const tokenEfficiency: TokenEfficiency = {
    avgTokenCost,
    medianTokenCost,
    tokenTrend,
    successPerMToken,
  }

  // 3. 用户评分趋势
  const ratedRuns = runs.filter((r) => r.userRating !== null)
  const ratings = ratedRuns.map((r) => r.userRating! as number)
  const averageRating =
    ratings.length > 0 ? ratings.reduce((s, v) => s + v, 0) / ratings.length : null

  const recentRatings = ratings.slice(-3)
  const earlierRatings = ratings.slice(-6, -3)
  const ratingTrend = computeRatingTrend(earlierRatings, recentRatings)

  const userRatingTrend: UserRatingTrend = {
    ratedCount: ratedRuns.length,
    averageRating,
    ratingTrend,
  }

  // 4. 错误类别分布
  const distribution: Record<string, number> = {}
  for (const run of failures) {
    const cat = run.errorCategory ?? 'unknown'
    distribution[cat] = (distribution[cat] ?? 0) + 1
  }

  const entries = Object.entries(distribution)
  const topCategory = entries.length > 0 ? entries.sort((a, b) => b[1] - a[1])[0][0] : null

  const errorDistribution: ErrorCategoryDistribution = {
    distribution,
    topCategory,
    diversity: entries.length,
  }

  // 5. 总体质量评分 (0-100)
  const overallQualityScore = computeOverallQualityScore(
    stats.successRate,
    tokenEfficiency,
    userRatingTrend,
    errorDistribution,
  )

  return {
    agentId,
    windowSize,
    stats,
    tokenEfficiency,
    userRatingTrend,
    errorDistribution,
    overallQualityScore,
  }
}

/**
 * 综合各维度计算总体质量评分。
 *
 * 评分权重:
 * - 成功率 (50%)
 * - Token 效率 (20%) —— 每百万 token 成功率越高越好
 * - 用户评分 (20%) —— 平均评分越高越好
 * - 错误多样性 (10%) —— 错误类型越少越好
 */
function computeOverallQualityScore(
  successRate: number,
  tokenEfficiency: TokenEfficiency,
  userRatingTrend: UserRatingTrend,
  errorDistribution: ErrorCategoryDistribution,
): number {
  // 成功率得分 (0-50)
  const successScore = successRate * 50

  // Token 效率得分 (0-20)
  // 每百万 token 成功 1 个得 2 分，最高 20 分
  const tokenScore = Math.min(tokenEfficiency.successPerMToken * 2, 20)

  // 用户评分得分 (0-20)
  // 评分 0-5 映射到 0-20 分
  const ratingScore =
    userRatingTrend.averageRating !== null
      ? (userRatingTrend.averageRating / 5) * 20
      : 10 // 无评分时给默认分

  // 错误多样性得分 (0-10)
  // 错误类型越少越好：1 种得 10 分，5 种以上得 0 分
  const diversityPenalty = Math.min(errorDistribution.diversity, 5)
  const diversityScore = ((5 - diversityPenalty) / 5) * 10

  // 令牌趋势惩罚
  const trendPenalty = tokenEfficiency.tokenTrend === 'increasing' ? -3 : tokenEfficiency.tokenTrend === 'decreasing' ? 3 : 0

  const finalScore = Math.max(0, Math.min(100, successScore + tokenScore + ratingScore + diversityScore + trendPenalty))

  return Math.round(finalScore)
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
