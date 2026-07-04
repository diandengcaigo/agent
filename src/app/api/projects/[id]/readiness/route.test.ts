import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getProjectReadiness: vi.fn(),
}))

vi.mock('@/server/readiness-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/readiness', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns readiness projection', async () => {
    service.getProjectReadiness.mockResolvedValue({
      projectId: 'prj_1',
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      teamCharter: null,
      capabilityCoverage: [],
      coverageSummary: {
        required: 0,
        satisfied: 0,
        optional: 0,
        unassigned: 0,
      },
      requiredCapabilities: 0,
      satisfiedRequiredCapabilities: 0,
      missingCapabilities: [],
      blockers: ['Team charter is missing'],
      nextStep: 'Create a team charter, assign required capability owners, and define exit criteria before launch.',
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/readiness'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      projectId: 'prj_1',
      status: 'BLOCKED',
      snapshot: {
        projectId: 'prj_1',
        status: 'BLOCKED',
      },
    })
  })
})
