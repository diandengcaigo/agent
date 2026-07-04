import { describe, expect, it } from 'vitest'

import { getOpenFgaOpaSummary } from './openfga-opa-summary'

describe('openfga-opa-summary', () => {
  it('keeps the policy engine plan in future-state mode', () => {
    const summary = getOpenFgaOpaSummary()

    expect(summary.localPermissionBoundaryPresent).toBe(true)
    expect(summary.policyPlanReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})
