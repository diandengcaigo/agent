import { describe, expect, it } from 'vitest'

import { getProviderSmokeMatrixSummary } from './provider-smoke-matrix'

describe('provider-smoke-matrix', () => {
  it('summarizes the current provider smoke matrix and expansion lanes', () => {
    const summary = getProviderSmokeMatrixSummary({})

    expect(summary.rows).toHaveLength(5)
    expect(summary.rows[0]?.id).toBe('openai-direct')
    expect(summary.rows[3]?.id).toBe('codex-lane')
    expect(summary.rows[3]?.title).toContain('Codex lane')
    expect(summary.rows[4]?.id).toBe('claude-code-lane')
    expect(summary.current).toContain('not configured')
  })
})
