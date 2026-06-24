import { describe, expect, it } from 'vitest'

import { providerSmokeSkipReason, readProviderSmokeReadiness } from './provider-smoke-readiness'

describe('provider smoke readiness', () => {
  it('reports missing env vars when no provider smoke config is set', () => {
    const readiness = readProviderSmokeReadiness({})

    expect(readiness.automatedReady).toBe(false)
    expect(readiness.missing).toEqual([
      'AGENTHUB_REAL_SMOKE_PROVIDER=openai|openai-compatible|anthropic',
      'AGENTHUB_REAL_SMOKE_MODEL',
    ])
    expect(providerSmokeSkipReason(readiness)).toContain('Provider smoke is not ready')
  })

  it('accepts OpenAI fallback key from OPENAI_API_KEY', () => {
    const readiness = readProviderSmokeReadiness({
      AGENTHUB_REAL_SMOKE_PROVIDER: 'openai',
      AGENTHUB_REAL_SMOKE_MODEL: 'gpt-4.1',
      OPENAI_API_KEY: 'sk-test',
    })

    expect(readiness.automatedReady).toBe(true)
    expect(readiness.missing).toEqual([])
  })

  it('requires base URL for OpenAI-compatible smoke', () => {
    const readiness = readProviderSmokeReadiness({
      AGENTHUB_REAL_SMOKE_PROVIDER: 'openai-compatible',
      AGENTHUB_REAL_SMOKE_MODEL: 'qwen-plus',
      AGENTHUB_REAL_SMOKE_API_KEY: 'key',
    })

    expect(readiness.automatedReady).toBe(false)
    expect(readiness.missing).toEqual(['AGENTHUB_REAL_SMOKE_BASE_URL'])
  })

  it('treats app settings keys as notes because gated smoke reads env vars', () => {
    const readiness = readProviderSmokeReadiness(
      {
        AGENTHUB_REAL_SMOKE_PROVIDER: 'anthropic',
        AGENTHUB_REAL_SMOKE_MODEL: 'claude-sonnet-4-6',
      },
      {
        openaiApiKey: null,
        anthropicApiKey: 'stored-key',
        anthropicBaseUrl: 'https://example.com',
      },
    )

    expect(readiness.automatedReady).toBe(false)
    expect(readiness.missing).toEqual(['AGENTHUB_REAL_SMOKE_API_KEY or ANTHROPIC_API_KEY'])
    expect(readiness.notes).toEqual([
      'App settings contains an Anthropic key, but the gated Playwright smoke reads env vars only.',
      'App settings contains an Anthropic base URL for manual Claude Code smoke.',
    ])
  })
})
