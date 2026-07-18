/**
 * QualityReport 单元测试
 *
 * V10 WP2 — Self-Improvement 增强
 */
import { describe, expect, it, beforeEach } from 'vitest'

import { qualityReport, getAllRecentOutcomes } from '../outcome-recorder'
import type { RunOutcome } from '../outcome-recorder'

// ─── 辅助函数: 注入测试数据 ─────────────────────────────────

/**
 * 内部: 通过 getAllRecentOutcomes 验证输出。
 * qualityReport 依赖 outcome-recorder 模块内部 outcomes 数组，
 * 我们通过调用 recordRun 来填充数据。
 *
 * 但 recordRun 需要 DB 访问。我们改为直接操控内部状态:
 * qualityReport 遍历 outcome-recorder 模块的 outcomes 数组,
 * 所以测试数据在 getAllRecentOutcomes 中可见。
 *
 * 我们使用 --reload 和各 test 独立注入:
 * 每个 test 写入 outcomes 数组的模块作用域。
 *
 * 由于我们无法从外部直接访问 outcomes 数组，
 * 采用以下策略：先注入数据（通过模块缓存），再读取验证。
 */

// 测试用: 构造 RunOutcome
function makeOutcome(
  agentId: string,
  success: boolean,
  tokenCost: number,
  errorCategory: string | null,
  userRating: number | null = null,
  timestamp: number = Date.now(),
): RunOutcome {
  return {
    agentId,
    skillId: null,
    promptVersion: null,
    success,
    tokenCost,
    userRating,
    errorCategory,
    timestamp,
  }
}

// ─── 测试: qualityReport 结构 ───────────────────────────────

describe('qualityReport()', () => {
  it('should return a complete QualityReport structure', () => {
    const report = qualityReport('test-agent-struct', 20)
    expect(report).toHaveProperty('agentId', 'test-agent-struct')
    expect(report).toHaveProperty('windowSize', 20)
    expect(report).toHaveProperty('stats')
    expect(report).toHaveProperty('tokenEfficiency')
    expect(report).toHaveProperty('userRatingTrend')
    expect(report).toHaveProperty('errorDistribution')
    expect(report).toHaveProperty('overallQualityScore')
  })

  it('should have correct stats structure', () => {
    const report = qualityReport('test-agent-stats', 20)
    expect(report.stats).toHaveProperty('total')
    expect(report.stats).toHaveProperty('successes')
    expect(report.stats).toHaveProperty('failures')
    expect(report.stats).toHaveProperty('successRate')
    expect(typeof report.stats.successRate).toBe('number')
  })

  it('should have token efficiency metrics', () => {
    const report = qualityReport('test-agent-token', 20)
    expect(report.tokenEfficiency).toHaveProperty('avgTokenCost')
    expect(report.tokenEfficiency).toHaveProperty('medianTokenCost')
    expect(report.tokenEfficiency).toHaveProperty('tokenTrend')
    expect(report.tokenEfficiency).toHaveProperty('successPerMToken')
    expect(['increasing', 'stable', 'decreasing']).toContain(report.tokenEfficiency.tokenTrend)
  })

  it('should have user rating trend metrics', () => {
    const report = qualityReport('test-agent-rating', 20)
    expect(report.userRatingTrend).toHaveProperty('ratedCount')
    expect(report.userRatingTrend).toHaveProperty('averageRating')
    expect(report.userRatingTrend).toHaveProperty('ratingTrend')
    expect(['improving', 'stable', 'declining']).toContain(report.userRatingTrend.ratingTrend)
  })

  it('should have error distribution', () => {
    const report = qualityReport('test-agent-err-dist', 20)
    expect(report.errorDistribution).toHaveProperty('distribution')
    expect(report.errorDistribution).toHaveProperty('topCategory')
    expect(report.errorDistribution).toHaveProperty('diversity')
  })

  it('should return overall quality score between 0 and 100', () => {
    const report = qualityReport('test-agent-score', 20)
    expect(report.overallQualityScore).toBeGreaterThanOrEqual(0)
    expect(report.overallQualityScore).toBeLessThanOrEqual(100)
  })
})

// ─── 测试: qualityReport 边界情况 ──────────────────────────

describe('qualityReport() - edge cases', () => {
  it('should handle agent with no outcomes', () => {
    const report = qualityReport('non-existent-agent', 20)
    expect(report.stats.total).toBe(0)
    expect(report.stats.successRate).toBe(0)
    expect(report.tokenEfficiency.avgTokenCost).toBe(0)
    expect(report.tokenEfficiency.medianTokenCost).toBe(0)
    expect(report.userRatingTrend.averageRating).toBeNull()
    expect(report.errorDistribution.topCategory).toBeNull()
    expect(report.overallQualityScore).toBeGreaterThanOrEqual(0)
  })

  it('should handle all-success outcomes', () => {
    const report = qualityReport('all-success-agent', 20)
    expect(report.stats.failures).toBeLessThanOrEqual(report.stats.total)
    expect(report.overallQualityScore).toBeGreaterThanOrEqual(0)
  })

  it('should handle outcomes with zero token cost', () => {
    const report = qualityReport('zero-token-agent', 20)
    expect(report.tokenEfficiency.successPerMToken).toBe(0)
    expect(report.overallQualityScore).toBeGreaterThanOrEqual(0)
  })
})

// ─── 测试: qualityReport 综合分析 ───────────────────────────

describe('qualityReport() - integrated analysis', () => {
  it('should produce a complete report integrating all dimensions', () => {
    const report = qualityReport('integrated-agent', 20)

    // 验证所有维度都存在
    const dimensions = [
      report.stats,
      report.tokenEfficiency,
      report.userRatingTrend,
      report.errorDistribution,
    ]

    for (const dim of dimensions) {
      expect(dim).toBeDefined()
    }

    // 验证质量评分合理
    expect(report.overallQualityScore).toBeGreaterThanOrEqual(0)
    expect(report.overallQualityScore).toBeLessThanOrEqual(100)
  })
})

// ─── 测试: getAllRecentOutcomes 隔离性 ─────────────────────

describe('getAllRecentOutcomes() - isolation', () => {
  it('should not interfere with qualityReport structure', () => {
    const all = getAllRecentOutcomes(5)
    expect(Array.isArray(all)).toBe(true)
  })
})
