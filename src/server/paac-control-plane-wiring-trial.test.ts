import { describe, expect, it } from 'vitest'

import { getControlPlaneWiringTrialSummary } from './paac-control-plane-wiring-trial'

describe('paac-control-plane-wiring-trial', () => {
  it('summarizes the control plane wiring trial boundary', () => {
    const summary = getControlPlaneWiringTrialSummary()

    expect(summary.status).toMatch(/pass|warn|fail/)
    expect(summary.checks).toHaveLength(5)
    expect(summary.checks[0]?.id).toBe('policy-trial')
    expect(summary.checks[4]?.id).toBe('trial-state')
  })
})
