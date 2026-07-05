import { describe, expect, it } from 'vitest'

import { getOpenAIAgentsSdkAdapterSummary } from './openai-agents-sdk-adapter'

describe('openai-agents-sdk-adapter', () => {
  it('summarizes the OpenAI Agents SDK adapter contract', () => {
    const summary = getOpenAIAgentsSdkAdapterSummary()

    expect(summary.existingProviderPathsReady).toBe(true)
    expect(summary.runtimePortReady).toBe(true)
    expect(summary.langGraphContractReady).toBe(true)
    expect(summary.contractReady).toBe(true)
    expect(summary.wiringReady).toBe(false)
    expect(summary.status).toBe('warn')
  })
})
