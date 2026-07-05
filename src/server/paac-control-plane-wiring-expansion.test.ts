import { describe, expect, it } from 'vitest'

import { getPaacControlPlaneWiringExpansionSummary } from './paac-control-plane-wiring-expansion'

describe('paac-control-plane-wiring-expansion', () => {
  it('summarizes the four lane control-plane wiring expansion', () => {
    const summary = getPaacControlPlaneWiringExpansionSummary()

    expect(summary.lanes).toHaveLength(4)
    expect(summary.lanes[0]?.id).toBe('policy')
    expect(summary.lanes[1]?.id).toBe('identity')
    expect(summary.lanes[2]?.id).toBe('secret')
    expect(summary.lanes[3]?.id).toBe('webhook')
    expect(summary.groupedTrialReady).toBe(true)
    expect(summary.status).toBe('warn')
  })
})
