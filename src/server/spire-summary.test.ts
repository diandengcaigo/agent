import { describe, expect, it } from 'vitest'

import { getSpireSummary } from './spire-summary'

describe('spire-summary', () => {
  it('keeps the workload identity plan in future-state mode', () => {
    const summary = getSpireSummary()

    expect(summary.localIdentityBoundaryPresent).toBe(true)
    expect(summary.workloadIdentityPlanReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})
