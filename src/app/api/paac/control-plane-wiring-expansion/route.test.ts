import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getPaacControlPlaneWiringExpansionSummary: vi.fn(),
}))

vi.mock('@/server/paac-control-plane-wiring-expansion', () => service)

import { GET } from './route'

beforeEach(() => {
  service.getPaacControlPlaneWiringExpansionSummary.mockReset()
})

describe('/api/paac/control-plane-wiring-expansion', () => {
  it('returns the control-plane wiring expansion summary', async () => {
    service.getPaacControlPlaneWiringExpansionSummary.mockResolvedValue({
      policyLaneReady: true,
      identityLaneReady: true,
      secretLaneReady: true,
      webhookLaneReady: true,
      groupedTrialReady: true,
      status: 'warn',
      current: 'ready',
      controls: [],
      evidence: [],
      lanes: [],
    })

    const response = await GET()
    const body = (await response.json()) as { policyLaneReady: boolean }

    expect(response.status).toBe(200)
    expect(body.policyLaneReady).toBe(true)
  })
})
