import { describe, expect, it } from 'vitest'

import { getDifyFlowiseProviderAdapterSummary } from './dify-flowise-provider-adapter'

describe('dify-flowise-provider-adapter', () => {
  it('keeps the provider adapter in contract-only status', () => {
    const summary = getDifyFlowiseProviderAdapterSummary()

    expect(summary.defaultOrchestratorReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.providerContractReady).toBe(true)
    expect(summary.operatorGuideReady).toBe(true)
    expect(summary.evidenceReady).toBe(true)
    expect(summary.wiringReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.checks.some((check) => check.id === 'provider-contract' && check.status === 'pass')).toBe(true)
    expect(summary.checks.some((check) => check.id === 'wiring' && check.status === 'warn')).toBe(true)
  })
})
