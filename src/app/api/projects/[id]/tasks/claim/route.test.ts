import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  claimReadyProjectTask: vi.fn(),
}))

vi.mock('@/server/paac-task-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/tasks/claim', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/tasks/claim', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('claims the next ready task', async () => {
    service.claimReadyProjectTask.mockResolvedValue({ id: 'ptsk_1', status: 'RUNNING' })

    const response = await POST(
      jsonRequest({ leaseOwner: 'worker-a', leaseMs: 60000 }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.claimReadyProjectTask).toHaveBeenCalledWith({
      projectId: 'prj_1',
      leaseOwner: 'worker-a',
      leaseMs: 60000,
    })
    expect(await response.json()).toEqual({ task: { id: 'ptsk_1', status: 'RUNNING' } })
  })

  it('returns 204 when no task is ready', async () => {
    service.claimReadyProjectTask.mockResolvedValue(null)

    const response = await POST(jsonRequest({ leaseOwner: 'worker-a' }), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(204)
  })
})
