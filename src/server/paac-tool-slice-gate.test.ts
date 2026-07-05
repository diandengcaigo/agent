import { describe, expect, it } from 'vitest'

import { summarizePaacToolSliceGate } from './paac-tool-slice-gate'

describe('paac-tool-slice-gate', () => {
  it('keeps low-risk tools auto-dispatch eligible and guarded tools blocked', () => {
    const gate = summarizePaacToolSliceGate({
      summary: {
        total: 3,
        lowRisk: 1,
        mediumRisk: 1,
        highRisk: 1,
        autoDispatchEligible: 1,
      },
      lowRiskTools: [
        {
          name: 'fs_read',
          title: 'Read File',
          description: 'Read file contents',
          riskLevel: 'low',
          autoDispatchEligible: true,
          category: 'read',
          rationale: 'safe',
        },
      ],
      guardedTools: [
        {
          name: 'bash',
          title: 'Shell Command',
          description: 'Run shell',
          riskLevel: 'medium',
          autoDispatchEligible: false,
          category: 'shell',
          rationale: 'guarded',
        },
        {
          name: 'deploy_artifact',
          title: 'Deploy Artifact',
          description: 'Publish artifact',
          riskLevel: 'high',
          autoDispatchEligible: false,
          category: 'publish',
          rationale: 'guarded',
        },
      ],
    })

    expect(gate.totalSignals).toBe(4)
    expect(gate.passedSignals).toBeGreaterThan(0)
    expect(gate.checks.some((check) => check.id === 'guarded-boundary')).toBe(true)
  })
})
