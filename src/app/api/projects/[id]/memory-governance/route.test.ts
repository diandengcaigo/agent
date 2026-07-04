import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getProjectMemoryGovernanceSnapshot: vi.fn(),
  listProjectMemoryGovernance: vi.fn(),
  summarizeProjectMemoryGovernance: vi.fn(),
  upsertProjectMemoryGovernance: vi.fn(),
}))

vi.mock('@/server/memory-governance-service', () => service)

import { GET, POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/memory-governance', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/memory-governance', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns governance summary', async () => {
    service.listProjectMemoryGovernance.mockResolvedValue([{ id: 'pmg_1', memoryId: 'pm_1', status: 'REVOKED' }])
    service.summarizeProjectMemoryGovernance.mockResolvedValue({
      total: 1,
      active: 0,
      revoked: 1,
      expired: 0,
    })
    service.getProjectMemoryGovernanceSnapshot.mockResolvedValue({
      projectId: 'prj_1',
      summary: {
        total: 1,
        active: 0,
        revoked: 1,
        expired: 0,
      },
      retrievalOrder: [],
      invalidatedMemoryIds: ['pm_1'],
      expiringSoonMemoryIds: [],
      nextStep: 'Create active governance records for the memories that should survive retrieval.',
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/memory-governance'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      items: [{ id: 'pmg_1', memoryId: 'pm_1', status: 'REVOKED' }],
      summary: { total: 1, active: 0, revoked: 1, expired: 0 },
      snapshot: {
        projectId: 'prj_1',
        summary: { total: 1, active: 0, revoked: 1, expired: 0 },
        retrievalOrder: [],
        invalidatedMemoryIds: ['pm_1'],
        expiringSoonMemoryIds: [],
        nextStep: 'Create active governance records for the memories that should survive retrieval.',
      },
    })
  })

  it('upserts memory governance', async () => {
    service.upsertProjectMemoryGovernance.mockResolvedValue({ id: 'pmg_1', memoryId: 'pm_1', status: 'REVOKED' })

    const response = await POST(
      jsonRequest({
        memoryId: 'pm_1',
        status: 'REVOKED',
        reason: 'Unsafe fact',
        revokedBy: 'owner-1',
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.upsertProjectMemoryGovernance).toHaveBeenCalledWith('prj_1', expect.objectContaining({
      memoryId: 'pm_1',
      status: 'REVOKED',
    }))
  })
})
