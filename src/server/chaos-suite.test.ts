import { describe, expect, it } from 'vitest'

import { summarizeChaosSuite } from './chaos-suite'

describe('summarizeChaosSuite', () => {
  it('marks the representative harness as healthy', () => {
    const summary = summarizeChaosSuite({
      abortRoute: true,
      abortPropagation: true,
      timeoutHandling: true,
      pendingCleanup: true,
      recoveryRunbooks: true,
      cleanupRunbooks: true,
      retryLoops: true,
    })

    expect(summary.passedSignals).toBe(5)
    expect(summary.failedSignals).toBe(0)
    expect(summary.checks.find((check) => check.id === 'abort-route')?.status).toBe('pass')
    expect(summary.checks.find((check) => check.id === 'timeout-handling')?.status).toBe('pass')
  })

  it('flags missing recovery coverage', () => {
    const summary = summarizeChaosSuite({
      abortRoute: false,
      abortPropagation: false,
      timeoutHandling: true,
      pendingCleanup: false,
      recoveryRunbooks: false,
      cleanupRunbooks: false,
      retryLoops: false,
    })

    expect(summary.failedSignals).toBeGreaterThan(0)
    expect(summary.checks.find((check) => check.id === 'abort-route')?.status).toBe('fail')
    expect(summary.checks.find((check) => check.id === 'cleanup-runbooks')?.status).toBe('fail')
  })
})
