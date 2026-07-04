import { describe, expect, it } from 'vitest'

import { getAgentScopeContractSpikeSummary } from './agentscope-contract-spike'

describe('agentscope-contract-spike', () => {
  it('summarizes the AgentScope contract spike', () => {
    const summary = getAgentScopeContractSpikeSummary()

    expect(summary.defaultOrchestratorReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.adapterStandardizationReady).toBe(true)
    expect(summary.gatewayBoundaryReady).toBe(true)
    expect(summary.agentScopeContractReady).toBe(true)
    expect(summary.agentScopeWiringReady).toBe(false)
    expect(summary.status).toBe('warn')
  })
})
