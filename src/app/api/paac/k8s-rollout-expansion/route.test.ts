import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getPaacK8sRolloutExpansionSummary: vi.fn(),
}))

vi.mock('@/server/paac-k8s-rollout-expansion', () => service)

import { GET } from './route'

beforeEach(() => {
  service.getPaacK8sRolloutExpansionSummary.mockReset()
})

describe('/api/paac/k8s-rollout-expansion', () => {
  it('returns the rollout expansion summary', async () => {
    service.getPaacK8sRolloutExpansionSummary.mockResolvedValue({
      helmSignals: 5,
      gitopsSignals: 6,
      dataLayerSignals: 5,
      rolloutResourceSignals: 5,
      totalChecks: 4,
      passedChecks: 4,
      warnedChecks: 0,
      failedChecks: 0,
      checks: [],
      current: 'future-state',
      controls: [],
      evidence: [],
    })

    const response = await GET()
    const body = (await response.json()) as { helmSignals: number }

    expect(response.status).toBe(200)
    expect(body.helmSignals).toBe(5)
  })
})
