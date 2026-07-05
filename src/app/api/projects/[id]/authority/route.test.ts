import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getAuthoritySummary: vi.fn(),
}))

vi.mock('@/server/authority-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/authority', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the authority summary', async () => {
    service.getAuthoritySummary.mockResolvedValue({
      projectId: 'prj_1',
      status: 'READY',
      reason: null,
      teamCharter: { authoritySummary: 'Owner controls scope and release sequencing', ownerId: 'owner-1', teamName: 'Core' },
      totalDecisions: 1,
      highRiskDecisions: 0,
      delegatedDecisions: 0,
      escalatedDecisions: 0,
      maxEscalationTier: 1,
      policy: [{ tier: 1, role: 'owner', scope: 'Low-risk scope and release decisions', exceptionRule: 'Escalate any medium or high risk decision' }],
      authorityTiers: [{ tier: 1, owners: ['owner-1'] }],
      exceptions: [],
      domains: [],
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/authority'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      summary: { projectId: 'prj_1', status: 'READY' },
    })
  })
})
