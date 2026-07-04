import { describe, expect, it } from 'vitest'

import { summarizeCloudNativePGValkeyGate } from './cloudnativepg-valkey-gate'

describe('cloudnativepg-valkey-gate', () => {
  it('summarizes runtime boundary and HA plan readiness', () => {
    const summary = summarizeCloudNativePGValkeyGate(
      'better-sqlite3',
      '{"dependencies":{"pg":"^8.0.0","valkey":"^1.0.0"}}',
      '# boundary\nCloudNativePG\nValkey\n',
      '# operator\n',
    )

    expect(summary.sqliteFirst).toBe(true)
    expect(summary.cloudNativePgControllerPresent).toBe(true)
    expect(summary.valkeyDependencyPresent).toBe(true)
    expect(summary.clusterHaPlanDefined).toBe(true)
    expect(summary.totalSignals).toBe(4)
    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
  })
})
