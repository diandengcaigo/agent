import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createProjectCheckpoint: vi.fn(),
  getProjectRecoverySnapshot: vi.fn(),
  listProjectRecoveryCheckpoints: vi.fn(),
  listProjectRecoveryDecisions: vi.fn(),
  releaseExpiredProjectTaskLeases: vi.fn(),
  requeueFailedProjectTasks: vi.fn(),
}))

vi.mock('@/server/project-recovery-service', () => service)

import { GET, POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/recovery', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/recovery', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns recovery snapshot data', async () => {
    service.getProjectRecoverySnapshot.mockResolvedValue({ generatedAt: 1 })
    service.listProjectRecoveryCheckpoints.mockResolvedValue([{ id: 'pchk_1' }])
    service.listProjectRecoveryDecisions.mockResolvedValue([{ id: 'prdv_1' }])

    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      snapshot: { generatedAt: 1 },
      checkpoints: [{ id: 'pchk_1' }],
      decisions: [{ id: 'prdv_1' }],
    })
  })

  it('creates a checkpoint', async () => {
    service.createProjectCheckpoint.mockResolvedValue({ id: 'pchk_1', label: 'manual checkpoint' })

    const response = await POST(
      jsonRequest({ action: 'checkpoint', label: 'manual checkpoint', createdBy: 'local-user' }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createProjectCheckpoint).toHaveBeenCalledWith({
      projectId: 'prj_1',
      label: 'manual checkpoint',
      summary: null,
      createdBy: 'local-user',
    })
  })

  it('releases expired leases', async () => {
    service.releaseExpiredProjectTaskLeases.mockResolvedValue({
      releasedTaskIds: ['ptsk_1'],
      decision: { id: 'prdv_1', action: 'release_expired_leases' },
    })

    const response = await POST(
      jsonRequest({ action: 'release-expired-leases', actorId: 'local-user' }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.releaseExpiredProjectTaskLeases).toHaveBeenCalledWith({
      projectId: 'prj_1',
      actorId: 'local-user',
      reason: null,
    })
  })
})
