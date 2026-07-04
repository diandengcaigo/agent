import { describe, expect, it } from 'vitest'

import { getMetaGPTTeamTemplateSummary } from './metagpt-team-template'

describe('metagpt-team-template', () => {
  it('summarizes the MetaGPT team template', () => {
    const summary = getMetaGPTTeamTemplateSummary()

    expect(summary.defaultOrchestratorReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.adapterStandardizationReady).toBe(true)
    expect(summary.gatewayBoundaryReady).toBe(true)
    expect(summary.contractSpikeReady).toBe(true)
    expect(summary.metaGPTTemplateReady).toBe(true)
    expect(summary.metaGPTWiringReady).toBe(false)
    expect(summary.status).toBe('warn')
  })
})
