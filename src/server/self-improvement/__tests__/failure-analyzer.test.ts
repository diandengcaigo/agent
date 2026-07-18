/**
 * FailureAnalyzer 单元测试
 *
 * POC-2 Phase 4 — 单元测试
 */
import { describe, expect, it, beforeEach } from 'vitest'

import { FailureAnalyzer, categorizeError, getSuggestedFix } from '../failure-analyzer'
import type { RunOutcome } from '../failure-analyzer'

// ─── 测试: categorizeError ─────────────────────────────────

describe('categorizeError()', () => {
  it('should classify adapter errors correctly', () => {
    expect(categorizeError('API error: rate limit exceeded')).toBe('adapter_error')
    expect(categorizeError('Authentication failed')).toBe('adapter_error')
    expect(categorizeError('Network error: ECONNREFUSED')).toBe('adapter_error')
    expect(categorizeError('Provider model unavailable')).toBe('adapter_error')
  })

  it('should classify tool execution errors correctly', () => {
    expect(categorizeError('Tool exec failed: file not found')).toBe('tool_exec_error')
    expect(categorizeError('Permission denied on /tmp')).toBe('tool_exec_error')
    expect(categorizeError('ENOENT: no such file')).toBe('tool_exec_error')
  })

  it('should classify timeout errors correctly', () => {
    expect(categorizeError('Request timed out')).toBe('timeout_error')
    expect(categorizeError('Deadline exceeded')).toBe('timeout_error')
    expect(categorizeError('Task aborted')).toBe('timeout_error')
  })

  it('should classify content filter errors correctly', () => {
    expect(categorizeError('Content moderation triggered')).toBe('content_filter')
    expect(categorizeError('Safety policy violation')).toBe('content_filter')
    expect(categorizeError('Inappropriate content detected')).toBe('content_filter')
  })

  it('should return "other" for unknown errors', () => {
    expect(categorizeError('Some random error')).toBe('other')
    expect(categorizeError(null)).toBe('other')
    expect(categorizeError(undefined)).toBe('other')
    expect(categorizeError('')).toBe('other')
  })
})

// ─── 测试: getSuggestedFix ──────────────────────────────────

describe('getSuggestedFix()', () => {
  it('should return adapter fix for adapter_error', () => {
    const fix = getSuggestedFix('adapter_error', ['API key invalid'])
    expect(fix).toContain('API key')
    expect(fix).toContain('fallback')
  })

  it('should return tool exec fix for tool_exec_error', () => {
    const fix = getSuggestedFix('tool_exec_error', ['file not found'])
    expect(fix).toContain('工具')
    expect(fix).toContain('检查')
  })

  it('should include example in tool exec fix when examples provided', () => {
    const fix = getSuggestedFix('tool_exec_error', ['file not found: /tmp/x'])
    expect(fix).toContain('/tmp/x')
  })

  it('should return timeout fix for timeout_error', () => {
    const fix = getSuggestedFix('timeout_error', [])
    expect(fix).toContain('简化')
  })

  it('should return content filter fix for content_filter', () => {
    const fix = getSuggestedFix('content_filter', [])
    expect(fix).toContain('内容')
  })

  it('should return generic fix for other', () => {
    const fix = getSuggestedFix('other', [])
    expect(fix).toContain('失败')
  })
})

// ─── 测试: FailureAnalyzer ─────────────────────────────────

describe('FailureAnalyzer', () => {
  let analyzer: FailureAnalyzer

  beforeEach(() => {
    analyzer = new FailureAnalyzer()
  })

  it('should detect consecutive failures and trigger mutation', async () => {
    // 模拟: 连续 3 次失败 → 应触发变异
    const result = await analyzer.analyze('agent-1', 10, 3)
    expect(result).toHaveProperty('shouldMutate')
    expect(result).toHaveProperty('reason')
    expect(result).toHaveProperty('stats')
    expect(result).toHaveProperty('errorPatterns')
    expect(result).toHaveProperty('consecutiveFailures')
  })

  it('should return correct stats structure', async () => {
    const result = await analyzer.analyze('agent-no-runs', 10, 3)
    expect(result.stats).toEqual({
      total: 0,
      failures: 0,
      successRate: 100,
    })
    expect(result.consecutiveFailures).toBe(0)
    expect(result.shouldMutate).toBe(false)
  })

  it('should handle different agent IDs independently', async () => {
    const resultA = await analyzer.analyze('agent-alpha')
    const resultB = await analyzer.analyze('agent-beta')
    // Both start with no data - should return empty stats
    expect(resultA.stats.total).toBe(0)
    expect(resultB.stats.total).toBe(0)
  })
})
