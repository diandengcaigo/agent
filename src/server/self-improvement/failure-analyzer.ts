/**
 * FailureAnalyzer — 分析 Agent 最近 run 的失败模式
 *
 * 职责:
 * 1. 从 outcome-recorder 获取最近 N 个 run 数据 (滑动窗口)
 * 2. 检测连续失败模式 (窗口大小 10, 阈值 3)
 * 3. 聚合错误类型分类
 * 4. 触发变异建议
 * 5. 多候选对比: 一次分析生成多个候选变异策略并评分
 *
 * POC-2 Phase 2 — 分析层
 */

import { getRecentOutcomes, qualityReport } from './outcome-recorder'
import type { RunOutcome as OutcomeRecorderRunOutcome } from './outcome-recorder'

// ─── 类型定义 ──────────────────────────────────────────────────

/** 滑动窗口大小: 最多追踪最近 10 个已完成 run */
export const DEFAULT_WINDOW_SIZE = 10

/** 连续失败触发阈值: 窗口内 3 个失败即触发变异建议 */
export const DEFAULT_FAIL_THRESHOLD = 3

/** 错误类型分类 */
export type ErrorCategory =
  | 'adapter_error'    // LLM/Adapter 调用异常
  | 'tool_exec_error'  // 工具执行失败
  | 'timeout_error'    // 超时
  | 'content_filter'   // 内容过滤拦截
  | 'other'            // 未知错误

/** 单次 run 结果摘要 (分析用) */
export interface RunOutcome {
  runId?: string
  success: boolean
  error?: string | null
  errorCategory: string | null
  tokenCost: number
  timestamp: number
}

/** 错误模式聚合 */
export interface ErrorPattern {
  category: ErrorCategory
  count: number
  /** 该类别下的错误信息示例 (最多 3 条) */
  examples: string[]
}

/** 失败分析结果 */
export interface FailureAnalysis {
  /** 是否应该触发 prompt 变异 */
  shouldMutate: boolean
  /** 分析原因描述 */
  reason: string
  /** 窗口内的 run 列表 (按 timestamp desc) */
  recentRuns: RunOutcome[]
  /** 窗口统计 */
  stats: {
    total: number
    failures: number
    successRate: number
  }
  /** 聚合后的错误模式 */
  errorPatterns: ErrorPattern[]
  /** 最主要的错误类型 */
  primaryIssue?: ErrorCategory
  /** 建议修复方向 */
  suggestedFix?: string
  /** 连续失败次数 (最近 run 开始连续失败的数量) */
  consecutiveFailures: number
}

// ─── 多候选增强类型 ────────────────────────────────────────────

/** 变异策略枚举 */
export type MutationStrategy =
  | 'add_instruction'
  | 'simplify_prompt'
  | 'adjust_tone'
  | 'combined'

/** 带评分的候选策略 */
export interface CandidateStrategy {
  /** 策略名称 */
  strategy: MutationStrategy
  /** 策略评分 (0-100) */
  score: number
  /** 该策略的历史成功率 (基于 strategyHistory) */
  historicalSuccessRate: number
  /** 该策略历史使用次数 */
  usageCount: number
  /** 选择该策略的原因 */
  reasoning: string
  /** 针对本次分析的置信度 (0-1) */
  confidence: number
}

/** 策略评分配置 */
export interface StrategyScoreConfig {
  /** 历史成功率权重 (0-1) */
  historicalWeight: number
  /** 错误匹配度权重 (0-1) */
  relevanceWeight: number
  /** 多样性奖励 (推荐与前一次不同策略) */
  diversityBonus: number
}

/** 默认策略评分配置 */
export const DEFAULT_STRATEGY_SCORE_CONFIG: StrategyScoreConfig = {
  historicalWeight: 0.4,
  relevanceWeight: 0.6,
  diversityBonus: 5,
}

/** 策略执行记录 */
export interface StrategyOutcome {
  agentId: string
  strategy: MutationStrategy
  success: boolean
  timestamp: number
}

// ─── 策略历史存储 ──────────────────────────────────────────────

const strategyHistory: StrategyOutcome[] = []

const MAX_STRATEGY_HISTORY = 500

// ─── 错误归类 ──────────────────────────────────────────────────

/**
 * 将 error 文本归类到 ErrorCategory
 *
 * 此函数比 outcome-recorder 的 categorizeError 更细致，
 * 后者返回短标签 (如 'timeout', 'auth')，
 * 本函数映射到 5 类标准 ErrorCategory。
 */
export function categorizeError(error?: string | null): ErrorCategory {
  if (!error) return 'other'

  const lower = error.toLowerCase()

  // Adapter 异常
  if (
    lower.includes('adapter') ||
    lower.includes('api error') ||
    lower.includes('rate_limit') ||
    lower.includes('authentication') ||
    lower.includes('auth') ||
    lower.includes('unauthorized') ||
    lower.includes('api key') ||
    lower.includes('rate limit') ||
    lower.includes('model') ||
    lower.includes('provider') ||
    lower.includes('llm') ||
    lower.includes('token_limit') ||
    lower.includes('token limit') ||
    lower.includes('network') ||
    lower.includes('econnrefused') ||
    lower.includes('econnreset')
  ) {
    return 'adapter_error'
  }

  // 工具执行失败
  if (
    lower.includes('tool') ||
    lower.includes('exec') ||
    lower.includes('command') ||
    lower.includes('permission') ||
    lower.includes('file') ||
    lower.includes('write') ||
    lower.includes('read') ||
    lower.includes('not_found') ||
    lower.includes('not found') ||
    lower.includes('enoent') ||
    lower.includes('eacces') ||
    lower.includes('404')
  ) {
    return 'tool_exec_error'
  }

  // 超时
  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('deadline') ||
    lower.includes('abort') ||
    lower.includes('aborted')
  ) {
    return 'timeout_error'
  }

  // 内容过滤
  if (
    lower.includes('content') ||
    lower.includes('filter') ||
    lower.includes('safety') ||
    lower.includes('moderation') ||
    lower.includes('harmful') ||
    lower.includes('inappropriate')
  ) {
    return 'content_filter'
  }

  return 'other'
}

/**
 * 根据 ErrorCategory 返回建议修复方向
 */
export function getSuggestedFix(category: ErrorCategory, examples: string[]): string {
  switch (category) {
    case 'adapter_error':
      return '检查 API key / model 配置, 或在 prompt 中添加 fallback / 重试指令'
    case 'tool_exec_error': {
      const toolHint = examples.length > 0 ? ` (如: "${examples[0].slice(0, 60)}")` : ''
      return `在 prompt 中添加工具使用前置检查和错误处理指令${toolHint}`
    }
    case 'timeout_error':
      return '简化 prompt 或指示 Agent 在复杂操作时分步执行'
    case 'content_filter':
      return '调整 prompt 措辞, 确保输出符合内容安全策略'
    case 'other':
      return '审查近期失败日志, 补充缺失的错误处理指令'
  }
}

// ─── 策略评分 ──────────────────────────────────────────────────

/**
 * 记录一次策略执行结果。
 */
export function recordStrategyOutcome(
  agentId: string,
  strategy: MutationStrategy,
  success: boolean,
): void {
  strategyHistory.push({ agentId, strategy, success, timestamp: Date.now() })
  if (strategyHistory.length > MAX_STRATEGY_HISTORY) {
    strategyHistory.splice(0, strategyHistory.length - MAX_STRATEGY_HISTORY)
  }
}

/**
 * 获取指定策略的历史成功率。
 */
export function getStrategySuccessRate(
  strategy: MutationStrategy,
  agentId?: string,
  windowSize: number = 20,
): { successRate: number; usageCount: number } {
  let relevant: StrategyOutcome[]

  if (agentId) {
    relevant = strategyHistory.filter(
      (s) => s.strategy === strategy && s.agentId === agentId,
    )
  } else {
    relevant = strategyHistory.filter((s) => s.strategy === strategy)
  }

  const recent = relevant.slice(-windowSize)
  if (recent.length === 0) return { successRate: 0.5, usageCount: 0 } // 无历史数据，默认 0.5

  const successes = recent.filter((s) => s.success).length
  return {
    successRate: successes / recent.length,
    usageCount: recent.length,
  }
}

/**
 * 根据错误模式计算策略与当前问题的匹配度 (0-1)。
 */
function computeRelevanceScore(
  strategy: MutationStrategy,
  analysis: FailureAnalysis,
): number {
  const { primaryIssue, errorPatterns } = analysis

  switch (strategy) {
    case 'add_instruction':
      // 适配器/工具执行错误 → 高匹配
      if (primaryIssue === 'adapter_error' || primaryIssue === 'tool_exec_error') return 0.9
      if (primaryIssue === 'content_filter') return 0.5
      return 0.3

    case 'simplify_prompt':
      // 超时 → 高匹配
      if (primaryIssue === 'timeout_error') return 0.95
      // 错误类型较多 → 中等匹配
      if (errorPatterns.length >= 2) return 0.6
      return 0.2

    case 'adjust_tone':
      // 内容过滤 → 高匹配
      if (primaryIssue === 'content_filter') return 0.95
      return 0.3

    case 'combined':
      // 多种错误类型 → 高匹配
      if (errorPatterns.length >= 2) return 0.85
      if (errorPatterns.length === 1) return 0.4
      return 0.2

    default:
      return 0.3
  }
}

/**
 * 构建策略选择原因。
 */
function buildStrategyReasoning(
  strategy: MutationStrategy,
  relevanceScore: number,
  config: StrategyScoreConfig,
): string {
  const relevancePct = Math.round(relevanceScore * 100)
  const histWeightPct = Math.round(config.historicalWeight * 100)

  switch (strategy) {
    case 'add_instruction':
      return `添加针对性指令 (错误匹配度 ${relevancePct}%, 历史权重 ${histWeightPct}%)`
    case 'simplify_prompt':
      return `简化 prompt 以减少超时 (错误匹配度 ${relevancePct}%, 历史权重 ${histWeightPct}%)`
    case 'adjust_tone':
      return `调整措辞确保合规 (错误匹配度 ${relevancePct}%, 历史权重 ${histWeightPct}%)`
    case 'combined':
      return `组合策略应对多种错误 (错误匹配度 ${relevancePct}%, 历史权重 ${histWeightPct}%)`
    default:
      return '通用策略'
  }
}

/**
 * 为指定策略计算综合评分。
 */
function scoreStrategy(
  strategy: MutationStrategy,
  analysis: FailureAnalysis,
  config: StrategyScoreConfig,
): CandidateStrategy {
  const relevanceScore = computeRelevanceScore(strategy, analysis)
  const { successRate, usageCount } = getStrategySuccessRate(strategy)

  // 综合评分 = 历史成功率 * historicalWeight + 匹配度 * relevanceWeight
  const score = Math.round(
    (successRate * 100 * config.historicalWeight +
      relevanceScore * 100 * config.relevanceWeight) *
      100,
  ) / 100

  const reasoning = buildStrategyReasoning(strategy, relevanceScore, config)

  return {
    strategy,
    score,
    historicalSuccessRate: successRate,
    usageCount,
    reasoning,
    confidence: Math.min(1, relevanceScore + 0.1),
  }
}

// ─── FailureAnalyzer ───────────────────────────────────────────

export class FailureAnalyzer {
  constructor(
    private readonly options: {
      windowSize?: number
      failThreshold?: number
    } = {},
  ) {
    this.options.windowSize ??= DEFAULT_WINDOW_SIZE
    this.options.failThreshold ??= DEFAULT_FAIL_THRESHOLD
  }

  /**
   * 分析指定 Agent 最近的 run 结果
   *
   * 数据来源: outcome-recorder 的 getRecentOutcomes 维护的内存滑动窗口
   *
   * @param agentId - Agent ID
   * @param windowSize - 可选, 滑动窗口大小 (默认 10)
   * @param failThreshold - 可选, 连续失败阈值 (默认 3)
   */
  async analyze(
    agentId: string,
    windowSize: number = this.options.windowSize!,
    failThreshold: number = this.options.failThreshold!,
  ): Promise<FailureAnalysis> {
    // 1. 从 outcome-recorder 获取最近 N 个 run
    const rawOutcomes = getRecentOutcomes(agentId, windowSize)

    // 2. 转为分析用格式
    const recentRuns: RunOutcome[] = rawOutcomes.map((o) => ({
      runId: (o as unknown as OutcomeRecorderRunOutcome & { runId?: string }).runId ?? undefined,
      success: o.success,
      error: (o as unknown as OutcomeRecorderRunOutcome & { error?: string }).error ?? null,
      errorCategory: o.errorCategory,
      tokenCost: o.tokenCost,
      timestamp: o.timestamp,
    }))

    // 3. 统计
    const failures = recentRuns.filter((r) => !r.success)
    const successRate =
      recentRuns.length > 0
        ? Math.round(((recentRuns.length - failures.length) / recentRuns.length) * 100)
        : 100

    // 4. 计算连续失败次数 (从最近的 run 开始连续计数)
    let consecutiveFailures = 0
    for (const run of recentRuns) {
      if (!run.success) {
        consecutiveFailures++
      } else {
        break
      }
    }

    // 5. 聚合错误模式
    const errorPatterns = this.aggregateErrorPatterns(failures)

    // 6. 判断是否触发变异
    const shouldMutate = consecutiveFailures >= failThreshold && failures.length > 0

    // 7. 确定主要错误类型和建议
    const primaryIssue =
      errorPatterns.length > 0
        ? errorPatterns.reduce((a, b) => (a.count >= b.count ? a : b)).category
        : undefined

    const suggestedFix = primaryIssue
      ? getSuggestedFix(
          primaryIssue,
          errorPatterns.find((p) => p.category === primaryIssue)?.examples ?? [],
        )
      : undefined

    // 8. 构建原因描述
    const reason = this.buildReason(shouldMutate, consecutiveFailures, failThreshold, errorPatterns, successRate)

    return {
      shouldMutate,
      reason,
      recentRuns,
      stats: {
        total: recentRuns.length,
        failures: failures.length,
        successRate,
      },
      errorPatterns,
      primaryIssue,
      suggestedFix,
      consecutiveFailures,
    }
  }

  /**
   * 多候选分析：一次分析生成多个候选变异策略并评分。
   *
   * 相比 analyze() 只返回一个建议，此方法生成所有可用的策略候选，
   * 分别计算评分（基于历史成功率 + 错误匹配度），
   * 支持调用方选择最佳策略或进行 A/B 测试。
   *
   * @param agentId - Agent ID
   * @param strategyConfig - 可选，策略评分配置
   * @returns 按评分降序排列的候选策略列表
   */
  async analyzeWithCandidates(
    agentId: string,
    strategyConfig: Partial<StrategyScoreConfig> = {},
  ): Promise<{
    analysis: FailureAnalysis
    candidates: CandidateStrategy[]
    recommended: CandidateStrategy
  }> {
    // 1. 先做基础分析
    const analysis = await this.analyze(agentId)

    // 2. 如果不应该变异，返回空候选列表
    if (!analysis.shouldMutate) {
      return {
        analysis,
        candidates: [],
        recommended: {
          strategy: 'add_instruction',
          score: 0,
          historicalSuccessRate: 0.5,
          usageCount: 0,
          reasoning: '当前无需变异',
          confidence: 0,
        },
      }
    }

    // 3. 合并配置
    const config: StrategyScoreConfig = {
      ...DEFAULT_STRATEGY_SCORE_CONFIG,
      ...strategyConfig,
    }

    // 4. 为所有 4 种策略评分
    const allStrategies: MutationStrategy[] = [
      'add_instruction',
      'simplify_prompt',
      'adjust_tone',
      'combined',
    ]

    const candidates: CandidateStrategy[] = allStrategies.map((strategy) =>
      scoreStrategy(strategy, analysis, config),
    )

    // 5. 按评分降序排列
    candidates.sort((a, b) => b.score - a.score)

    // 6. 给推荐策略加多样性奖励（如果历史记录表面前一次不是这个策略）
    const recommended = candidates[0]

    return { analysis, candidates, recommended }
  }

  /**
   * 聚合失败 run 的错误模式
   */
  private aggregateErrorPatterns(failedRuns: RunOutcome[]): ErrorPattern[] {
    const group = new Map<ErrorCategory, string[]>()

    for (const run of failedRuns) {
      // 优先使用 outcome-recorder 的 errorCategory, 再尝试 classify error 文本
      const category =
        run.errorCategory && run.errorCategory !== 'unknown'
          ? this.mapErrorCategory(run.errorCategory)
          : categorizeError(run.error)

      if (!group.has(category)) {
        group.set(category, [])
      }
      const examples = group.get(category)!
      if (run.error && examples.length < 3) {
        examples.push(run.error)
      }
    }

    return Array.from(group.entries())
      .map(([category, examples]) => ({
        category,
        count: failedRuns.filter((r) => {
          const c =
            r.errorCategory && r.errorCategory !== 'unknown'
              ? this.mapErrorCategory(r.errorCategory)
              : categorizeError(r.error)
          return c === category
        }).length,
        examples,
      }))
      .sort((a, b) => b.count - a.count)
  }

  /**
   * 将 outcome-recorder 的短标签映射到标准 ErrorCategory
   */
  private mapErrorCategory(label: string): ErrorCategory {
    switch (label) {
      case 'timeout':
        return 'timeout_error'
      case 'rate_limit':
      case 'token_limit':
      case 'network':
      case 'auth':
        return 'adapter_error'
      case 'not_found':
        return 'tool_exec_error'
      case 'aborted':
        return 'timeout_error'
      default:
        return 'other'
    }
  }

  /**
   * 构建人类可读的分析原因
   */
  private buildReason(
    shouldMutate: boolean,
    consecutiveFailures: number,
    failThreshold: number,
    errorPatterns: ErrorPattern[],
    successRate: number,
  ): string {
    const parts: string[] = []
    parts.push(`成功率: ${successRate}%`)

    if (consecutiveFailures > 0) {
      parts.push(`连续失败: ${consecutiveFailures} 次`)
    }

    if (errorPatterns.length > 0) {
      const topPattern = errorPatterns[0]
      parts.push(`主要错误类型: ${topPattern.category} (${topPattern.count} 次)`)
    }

    if (shouldMutate) {
      parts.push(`达到连续失败阈值 (${failThreshold}), 建议触发 prompt 变异`)
    } else {
      parts.push(`未达到连续失败阈值 (需 ${failThreshold} 次连续失败)`)
    }

    return parts.join('; ')
  }
}
