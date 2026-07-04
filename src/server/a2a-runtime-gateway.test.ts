import { describe, expect, it } from 'vitest'

import { getA2ARuntimeGatewaySummary } from './a2a-runtime-gateway'

describe('a2a-runtime-gateway', () => {
  it('summarizes the A2A runtime gateway contract', () => {
    const summary = getA2ARuntimeGatewaySummary()

    expect(summary.defaultOrchestratorReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.adapterStandardizationReady).toBe(true)
    expect(summary.gatewayContractReady).toBe(true)
    expect(summary.gatewayWiringReady).toBe(false)
    expect(summary.status).toBe('warn')
  })
})
