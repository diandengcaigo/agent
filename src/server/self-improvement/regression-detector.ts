/**
 * RegressionDetector — 降级检测：对比 prompt 变体前后的成功率
 *
 * 职责:
 * 1. 获取指定 agent 的最近 runs，按 promptVersion 分组
 * 2. 使用滑动窗口算法：前 10 runs (旧 prompt) vs 后 10 runs (新 prompt)
 * 3. 计算并对比成功率，低于阈值触发回滚建议
 *
 * POC-2 Phase 4 — 降级检测层
 */

import { getRecentOutcomes } from './outcome-recorder'
import type { RunOutcome } from './outcome-recorder'

// ─── 常量 ────────────────────────────────────────────────────

/** 默认滑动窗口大小 */
export const DEFAULT_WINDOW_SIZE = 10

/** 成功率阈值：低于此值触发回滚 */
export const DEFAULT_SUCCESS_THRESHOLD = 0.8

// ─── 类型定义 ────────────────────────────────────────────────

/** 降级检测结果 */
export interface RegressionResult {
  /** 是否发生降级（新 prompt 成功率低于阈值） */
  hasRegression: boolean
  /** 旧 prompt 版本的成功率 (0~1) */
  oldSuccessRate: number
  /** 新 prompt 版本的成功率 (0~1) */
  newSuccessRate: number
  /** 旧版本统计 */
  oldStats: {
    total: number
    successes: number
    failures: number
  }
  /** 新版本统计 */
  newStats: {
    total: number
    successes: number
    failures: number
  }
  /** 推荐操作 */
  recommendation: 'rollback' | 'keep' | 'monitor'
  /** 分析详情 */
  detail: string
}

// ─── RegressionDetector ──────────────────────────────────────

export class RegressionDetector {
  constructor(
    private readonly options: {
      windowSize?: number
      successThreshold?: number
    } = {},
  ) {
    this.options.windowSize ??= DEFAULT_WINDOW_SIZE
    this.options.successThreshold ??= DEFAULT_SUCCESS_THRESHOLD
  }

  /**
   * 检测指定 agent 在 prompt 变体切换前后的成功率变化。
   *
   * 使用滑动窗口算法：
   *   1. 从 outcome-recorder 获取最近 N 个 run
   *   2. 按 promptVersion 分组为 "旧版本" 和 "新版本"
   *   3. 如果新版本存在且成功率 < 阈值 → 降级
   *   4. 如果新旧版本成功率差 > 0.15 → 降级
   *
   * @param agentId - Agent ID
   * @param newPromptVersion - 新的 prompt 版本标记
   * @param windowSize - 可选，滑动窗口大小（默认 10）
   */
  detect(
    agentId: string,
    newPromptVersion: string,
    windowSize: number = this.options.windowSize!,
  ): RegressionResult {
    // 1. 获取最近 N 个 run
    const recentRuns = getRecentOutcomes(agentId, windowSize * 2)

    // 2. 按 promptVersion 分组
    const oldRuns = recentRuns.filter((r) => r.promptVersion !== newPromptVersion)
    const newRuns = recentRuns.filter((r) => r.promptVersion === newPromptVersion)

    // 3. 如果新版本 runs 不足，说明切换可能刚发生或未发生
    if (newRuns.length === 0) {
      return {
        hasRegression: false,
        oldSuccessRate: computeSuccessRate(oldRuns),
        newSuccessRate: 0,
        oldStats: computeStats(oldRuns),
        newStats: { total: 0, successes: 0, failures: 0 },
        recommendation: 'monitor',
        detail: `新版本 "${newPromptVersion}" 尚未有 run 记录，无法检测降级`,
      }
    }

    // 4. 各取窗口大小（各自取最近的 windowSize 条）
    const oldWindow = oldRuns.slice(-windowSize)
    const newWindow = newRuns.slice(-windowSize)

    const oldSuccessRate = computeSuccessRate(oldWindow)
    const newSuccessRate = computeSuccessRate(newWindow)

    const oldStats = computeStats(oldWindow)
    const newStats = computeStats(newWindow)

    // 5. 判断降级
    const threshold = this.options.successThreshold!
    const rateDrop = oldSuccessRate - newSuccessRate
    const hasRegression = newSuccessRate < threshold || rateDrop > 0.15

    // 6. 生成推荐
    let recommendation: 'rollback' | 'keep' | 'monitor'
    let detail: string

    if (newSuccessRate < threshold) {
      recommendation = 'rollback'
      detail = [
        `新版本 "${newPromptVersion}" 成功率为 ${(newSuccessRate * 100).toFixed(1)}%`,
        `低于阈值 ${(threshold * 100).toFixed(0)}%`,
        oldWindow.length > 0
          ? `旧版本成功率为 ${(oldSuccessRate * 100).toFixed(1)}%`
          : '无旧版本对比数据',
      ].join('，')
    } else if (rateDrop > 0.15) {
      recommendation = 'rollback'
      detail = [
        `新版本 "${newPromptVersion}" 成功率 (${(newSuccessRate * 100).toFixed(1)}%)`,
        `相比旧版本 (${(oldSuccessRate * 100).toFixed(1)}%) 下降超过 15%`,
      ].join('')
    } else if (rateDrop > 0.05) {
      recommendation = 'monitor'
      detail = [
        `新版本 "${newPromptVersion}" 成功率 (${(newSuccessRate * 100).toFixed(1)}%)`,
        `相比旧版本 (${(oldSuccessRate * 100).toFixed(1)}%) 略有下降，继续观察`,
      ].join('，')
    } else {
      recommendation = 'keep'
      detail = [
        `新版本 "${newPromptVersion}" 成功率 (${(newSuccessRate * 100).toFixed(1)}%)`,
        `表现稳定，旧版本为 ${(oldSuccessRate * 100).toFixed(1)}%`,
      ].join('，')
    }

    return {
      hasRegression,
      oldSuccessRate,
      newSuccessRate,
      oldStats,
      newStats,
      recommendation,
      detail,
    }
  }
}

// ─── 工具函数 ────────────────────────────────────────────────

function computeSuccessRate(runs: RunOutcome[]): number {
  if (runs.length === 0) return 0
  const successes = runs.filter((r) => r.success).length
  return successes / runs.length
}

function computeStats(runs: RunOutcome[]): {
  total: number
  successes: number
  failures: number
} {
  const successes = runs.filter((r) => r.success).length
  return {
    total: runs.length,
    successes,
    failures: runs.length - successes,
  }
}
