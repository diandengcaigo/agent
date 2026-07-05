import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createTeamCharter: vi.fn(),
  getTeamCharterReadiness: vi.fn(),
  updateTeamCharter: vi.fn(),
}))

vi.mock('@/server/team-charter-service', () => service)

import { GET, PATCH, POST } from './route'

function jsonRequest(body: unknown, method: 'POST' | 'PATCH') {
  return new Request('http://localhost/api/projects/prj_1/team-charter', {
    method,
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/team-charter', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the readiness snapshot', async () => {
    service.getTeamCharterReadiness.mockResolvedValue({
      teamCharter: null,
      readiness: {
        status: 'BLOCKED',
        reason: 'Team charter is missing',
        blockers: ['Team charter is missing'],
        missingCapabilities: [],
        totalRequiredCapabilities: 0,
        satisfiedRequiredCapabilities: 0,
        coverageSummary: {
          required: 0,
          satisfied: 0,
          optional: 0,
          unassigned: 0,
        },
        nextStep: 'Create a team charter, assign required capability owners, and define exit criteria before launch.',
      },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/team-charter'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      teamCharter: null,
      readiness: { status: 'BLOCKED' },
      snapshot: {
        teamCharter: null,
        readiness: { status: 'BLOCKED' },
      },
    })
  })

  it('creates a team charter', async () => {
    service.createTeamCharter.mockResolvedValue({ id: 'tc_1', projectId: 'prj_1', teamName: 'Core' })

    const response = await POST(
      jsonRequest(
        {
          teamName: ' Core ',
          mission: 'Ship the product',
          outcomeContract: 'Deliver a production-ready slice',
          ownerId: 'local-user',
          authoritySummary: 'Can decide release scope',
          exitCriteria: ['Acceptance green'],
          capabilityCoverage: [{ capability: 'planning', required: true, ownerAgentId: 'ag_pm' }],
        },
        'POST',
      ),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createTeamCharter).toHaveBeenCalledWith('prj_1', expect.objectContaining({
      teamName: ' Core ',
      mission: 'Ship the product',
    }))
  })

  it('updates a team charter', async () => {
    service.updateTeamCharter.mockResolvedValue({ id: 'tc_1', projectId: 'prj_1', teamName: 'Core' })

    const response = await PATCH(
      jsonRequest(
        {
          expectedVersion: 1,
          teamName: 'Core',
          mission: 'Ship the product',
          outcomeContract: 'Deliver a production-ready slice',
          ownerId: 'local-user',
          authoritySummary: 'Can decide release scope',
          exitCriteria: ['Acceptance green'],
          capabilityCoverage: [{ capability: 'planning', required: true, ownerAgentId: 'ag_pm' }],
        },
        'PATCH',
      ),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.updateTeamCharter).toHaveBeenCalledWith('prj_1', expect.objectContaining({
      expectedVersion: 1,
      teamName: 'Core',
    }))
  })
})
