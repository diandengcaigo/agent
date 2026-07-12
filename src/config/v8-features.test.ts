import { afterEach, describe, expect, it, vi } from 'vitest'

import { buildV8FeatureFlags, isV8Enabled, resetV8FeatureFlags } from './v8-features'

describe('v8 feature flags', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
    vi.unstubAllEnvs()
  })

  it('keeps the V8 POC flags disabled by default', () => {
    const flags = buildV8FeatureFlags()

    expect(flags.selfImprovement).toBe(false)
    expect(flags.evaluation).toBe(false)
    expect(flags.canary).toBe(false)
    expect(flags.temporalPoc).toBe(false)
    expect(isV8Enabled('selfImprovement')).toBe(false)
  })

  it('supports explicit environment overrides', () => {
    process.env.AGENTHUB_V8_FEATURES = 'selfImprovement=true,evaluation=true,canary=false'
    resetV8FeatureFlags()

    const flags = buildV8FeatureFlags()

    expect(flags.selfImprovement).toBe(true)
    expect(flags.evaluation).toBe(true)
    expect(flags.canary).toBe(false)
  })
})
