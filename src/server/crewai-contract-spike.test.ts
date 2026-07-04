import { describe, expect, it } from 'vitest'

import { getCrewAIContractSpikeSummary } from './crewai-contract-spike'

describe('crewai-contract-spike', () => {
  it('summarizes the CrewAI contract spike', () => {
    const summary = getCrewAIContractSpikeSummary()

    expect(summary.defaultOrchestratorReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.adapterStandardizationReady).toBe(true)
    expect(summary.gatewayBoundaryReady).toBe(true)
    expect(summary.crewAIContractReady).toBe(true)
    expect(summary.crewAIWiringReady).toBe(false)
    expect(summary.status).toBe('warn')
  })
})
