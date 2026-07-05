import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getLeadershipSummary: vi.fn(),
}))

vi.mock('@/server/leadership-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/leadership', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns leadership summary', async () => {
    service.getLeadershipSummary.mockResolvedValue({
      projectId: 'prj_1',
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      blockers: ['Team charter is missing'],
      nextStep: 'Create the team charter before delegating authority or recording escalation decisions.',
      teamCharter: null,
      decisionLedger: {
        status: 'BLOCKED',
        reason: 'Decision ledger is empty',
        totalEntries: 0,
        highRiskEntries: 0,
        missingEvidenceEntries: 0,
      },
      authority: {
        projectId: 'prj_1',
        status: 'BLOCKED',
        reason: 'Team charter is missing',
        teamCharter: null,
        totalDecisions: 0,
        highRiskDecisions: 0,
        delegatedDecisions: 0,
        escalatedDecisions: 0,
        maxEscalationTier: 0,
        policy: [],
        authorityTiers: [],
        exceptions: [],
        domains: [],
      },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/leadership'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      summary: {
        projectId: 'prj_1',
        status: 'BLOCKED',
      },
      snapshot: {
        projectId: 'prj_1',
        status: 'BLOCKED',
      },
    })
  })
})
