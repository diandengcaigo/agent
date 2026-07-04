import { describe, expect, it } from 'vitest'

import { getPaacToolSlice } from './paac-tool-slice'

describe('paac-tool-slice', () => {
  it('separates low-risk tools from guarded tools', () => {
    const slice = getPaacToolSlice()

    expect(slice.summary.lowRisk).toBeGreaterThan(0)
    expect(slice.lowRiskTools.every((tool) => tool.autoDispatchEligible)).toBe(true)
    expect(slice.lowRiskTools.every((tool) => tool.riskLevel === 'low')).toBe(true)
    expect(slice.guardedTools.some((tool) => tool.riskLevel !== 'low')).toBe(true)
    expect(slice.summary.total).toBe(slice.lowRiskTools.length + slice.guardedTools.length)
  })
})
