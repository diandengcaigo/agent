import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  PaacTaskServiceError: class PaacTaskServiceError extends Error {
    constructor(
      message: string,
      public readonly code: string,
    ) {
      super(message)
    }
  },
  completeProjectTask: vi.fn(),
}))

vi.mock('@/server/paac-task-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/project-tasks/ptsk_1/complete', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/project-tasks/[id]/complete', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('completes a task', async () => {
    service.completeProjectTask.mockResolvedValue({ id: 'ptsk_1', status: 'COMPLETED' })

    const response = await POST(jsonRequest({ expectedVersion: 1 }), {
      params: Promise.resolve({ id: 'ptsk_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.completeProjectTask).toHaveBeenCalledWith('ptsk_1', { expectedVersion: 1 })
    expect(await response.json()).toEqual({ task: { id: 'ptsk_1', status: 'COMPLETED' } })
  })

  it('maps stale versions to 409', async () => {
    service.completeProjectTask.mockRejectedValue(
      new service.PaacTaskServiceError('stale', 'PAAC_TASK_VERSION_CONFLICT'),
    )

    const response = await POST(jsonRequest({ expectedVersion: 1 }), {
      params: Promise.resolve({ id: 'ptsk_1' }),
    })

    expect(response.status).toBe(409)
  })
})
