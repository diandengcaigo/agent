import { describe, expect, it } from 'vitest'

import { summarizePaacK8sRolloutExpansion } from './paac-k8s-rollout-expansion'

describe('paac-k8s-rollout-expansion', () => {
  it('summarizes the rollout expansion boundary', () => {
    const summary = summarizePaacK8sRolloutExpansion({
      helmSignals: ['a', 'b', 'c', 'd', 'e'],
      gitopsSignals: ['a', 'b', 'c', 'd', 'e', 'f'],
      dataLayerSignals: ['a', 'b', 'c', 'd', 'e'],
      rolloutResourceSignals: ['a', 'b', 'c', 'd', 'e'],
    })

    expect(summary.totalChecks).toBe(4)
    expect(summary.passedChecks).toBe(4)
    expect(summary.warnedChecks).toBe(0)
    expect(summary.failedChecks).toBe(0)
    expect(summary.checks[0]?.status).toBe('pass')
    expect(summary.current).toContain('future-state')
  })

  it('flags incomplete rollout signals', () => {
    const summary = summarizePaacK8sRolloutExpansion({
      helmSignals: ['a'],
      gitopsSignals: ['a'],
      dataLayerSignals: ['a'],
      rolloutResourceSignals: ['a'],
    })

    expect(summary.failedChecks).toBe(1)
    expect(summary.checks.find((check) => check.id === 'helm-chart')?.status).toBe('fail')
    expect(summary.checks.find((check) => check.id === 'gitops-rollout')?.status).toBe('warn')
  })
})
