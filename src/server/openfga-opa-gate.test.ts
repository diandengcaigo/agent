import { describe, expect, it } from 'vitest'

import { summarizeOpenFgaOpaGate } from './openfga-opa-gate'

describe('openfga-opa-gate', () => {
  it('summarizes local permission boundaries and external policy engine absence', () => {
    const summary = summarizeOpenFgaOpaGate(
      'permission isolation',
      'handoff risk command approval',
      'workspace allowlist',
      'workspace tool slice',
      '# OpenFGA / OPA\npolicy inputs\n',
      '# inputs\n',
    )

    expect(summary.localPermissionBoundaryPresent).toBe(true)
    expect(summary.handoffRiskBoundaryPresent).toBe(true)
    expect(summary.commandApprovalBoundaryPresent).toBe(true)
    expect(summary.workspaceAllowlistPresent).toBe(true)
    expect(summary.externalPolicyEnginePresent).toBe(false)
    expect(summary.totalSignals).toBe(5)
    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
  })
})
