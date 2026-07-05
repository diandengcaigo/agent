import { describe, expect, it } from 'vitest'

import { getSecuritySuiteSummary } from './security-suite'

describe('getSecuritySuiteSummary', () => {
  it('summarizes command policy and provider smoke readiness', () => {
    const summary = getSecuritySuiteSummary({})

    expect(summary.commandPolicy.blockedSamplePasses).toBe(summary.commandPolicy.blockedSamples)
    expect(summary.commandPolicy.allowedSamplePasses).toBe(summary.commandPolicy.allowedSamples)
    expect(summary.providerSmoke.automatedReady).toBe(false)
    expect(summary.checks.find((check) => check.id === 'command-policy')?.status).toBe('pass')
    expect(summary.checks.find((check) => check.id === 'provider-smoke')?.status).toBe('warn')
  })

  it('marks provider smoke as ready when env is complete', () => {
    const summary = getSecuritySuiteSummary({
      AGENTHUB_REAL_SMOKE_PROVIDER: 'openai',
      AGENTHUB_REAL_SMOKE_MODEL: 'gpt-4.1',
      OPENAI_API_KEY: 'sk-test',
    })

    expect(summary.providerSmoke.automatedReady).toBe(true)
    expect(summary.providerSmoke.skipReason).toBe('Provider smoke configuration is ready.')
    expect(summary.checks.find((check) => check.id === 'provider-smoke')?.status).toBe('pass')
  })
})
