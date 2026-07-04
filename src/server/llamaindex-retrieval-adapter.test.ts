import { describe, expect, it } from 'vitest'

import { getLlamaIndexRetrievalAdapterSummary } from './llamaindex-retrieval-adapter'

describe('llamaindex-retrieval-adapter', () => {
  it('keeps the retrieval adapter in contract-only status', () => {
    const summary = getLlamaIndexRetrievalAdapterSummary()

    expect(summary.defaultOrchestratorReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.providerBoundaryReady).toBe(true)
    expect(summary.retrievalContractReady).toBe(true)
    expect(summary.operatorGuideReady).toBe(true)
    expect(summary.wiringReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.checks.some((check) => check.id === 'provider-boundary' && check.status === 'pass')).toBe(true)
    expect(summary.checks.some((check) => check.id === 'wiring' && check.status === 'warn')).toBe(true)
  })
})
