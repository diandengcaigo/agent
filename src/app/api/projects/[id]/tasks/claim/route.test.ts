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
  claimReadyProjectTask: vi.fn(),
}))

vi.mock('@/server/paac-task-service', () => service)

import { ApiErrorEnvelopeSchema } from '@/shared/roadmap-domain-contracts'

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

  it('returns the contracted validation envelope for invalid claims', async () => {
    const response = await POST(jsonRequest({ leaseOwner: '', leaseMs: -1 }), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(400)
    expect(service.claimReadyProjectTask).not.toHaveBeenCalled()
    expect(ApiErrorEnvelopeSchema.parse(await response.json()).error.code).toBe('VALIDATION_ERROR')
  })

  it('maps service validation failures to the contracted envelope', async () => {
    service.claimReadyProjectTask.mockRejectedValue(
      new service.PaacTaskServiceError('bad lease', 'PAAC_TASK_INVALID_INPUT'),
    )

    const response = await POST(jsonRequest({ leaseOwner: 'worker-a', leaseMs: 99_999_999 }), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(400)
    expect(ApiErrorEnvelopeSchema.parse(await response.json()).error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'PAAC_TASK_INVALID_INPUT',
    })
  })
})
