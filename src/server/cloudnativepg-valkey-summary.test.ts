import { describe, expect, it } from 'vitest'

import { getCloudNativePGValkeySummary } from './cloudnativepg-valkey-summary'

describe('cloudnativepg-valkey-summary', () => {
  it('keeps the data-layer plan in future-state mode', () => {
    const summary = getCloudNativePGValkeySummary()

    expect(summary.sqliteFirst).toBe(true)
    expect(summary.clusterReadinessReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})
