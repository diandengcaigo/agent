import { describe, expect, it } from 'vitest'

import { getLangGraphAdapterSummary } from './langgraph-adapter'

describe('langgraph-adapter', () => {
  it('summarizes the LangGraph adapter contract', () => {
    const summary = getLangGraphAdapterSummary()

    expect(summary.defaultOrchestratorReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.contractReady).toBe(true)
    expect(summary.wiringReady).toBe(false)
    expect(summary.status).toBe('warn')
  })
})
