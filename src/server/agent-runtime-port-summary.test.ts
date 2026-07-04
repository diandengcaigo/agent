import { describe, expect, it } from 'vitest'

import { getAgentRuntimePortSummary } from './agent-runtime-port-summary'

describe('agent-runtime-port-summary', () => {
  it('keeps runtime adapters in future-expansion mode', () => {
    const summary = getAgentRuntimePortSummary()

    expect(summary.runtimeCatalogReady).toBe(true)
    expect(summary.adapterExpansionReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})
