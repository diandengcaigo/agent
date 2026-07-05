import { describe, expect, it } from 'vitest'

import { summarizeSpireGate } from './spire-gate'

describe('spire-gate', () => {
  it('summarizes local identity boundary and external controller absence', () => {
    const summary = summarizeSpireGate(
      'tenant identity release identity agent identity',
      'tenant identity',
      'release identity',
      '# SPIRE\nmTLS binding\n',
    )

    expect(summary.localIdentityBoundaryPresent).toBe(true)
    expect(summary.tenantReleaseIdentityPresent).toBe(true)
    expect(summary.workloadIdentityControllerPresent).toBe(false)
    expect(summary.mtlsBindingPlanDefined).toBe(true)
    expect(summary.totalSignals).toBe(4)
    expect(summary.passedSignals).toBe(3)
    expect(summary.failedSignals).toBe(0)
  })
})
