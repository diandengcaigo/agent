import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  CronServiceError: class CronServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'CRON_INVALID_SCHEDULE'
        | 'CRON_JOB_NOT_FOUND'
        | 'CRON_CONVERSATION_NOT_FOUND'
        | 'CRON_AGENT_NOT_FOUND'
        | 'CRON_JOB_UPDATE_MISSING_ROW',
    ) {
      super(message)
      this.name = 'CronServiceError'
    }
  },
  deleteCronJob: vi.fn(),
  updateCronJob: vi.fn(),
}))

vi.mock('@/server/cron-service', () => service)

import { DELETE, PATCH } from './route'

function patchRequest(body: unknown) {
  return new Request('http://localhost/api/cron-jobs/cj_1', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/cron-jobs/:id', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the job is missing on delete', async () => {
    service.deleteCronJob.mockRejectedValueOnce(
      new service.CronServiceError('Cron job not found: cj_missing', 'CRON_JOB_NOT_FOUND'),
    )

    const response = await DELETE(
      new Request('http://localhost/api/cron-jobs/cj_missing', { method: 'DELETE' }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'cj_missing' }) },
    )

    expect(response.status).toBe(404)
  })

  it('returns 400 when schedule validation fails on patch', async () => {
    service.updateCronJob.mockRejectedValueOnce(
      new service.CronServiceError('Invalid schedule: nope', 'CRON_INVALID_SCHEDULE'),
    )

    const response = await PATCH(patchRequest({ schedule: 'nope' }), {
      params: Promise.resolve({ id: 'cj_1' }),
    })

    expect(response.status).toBe(400)
  })

  it('returns 500 for unexpected patch failures', async () => {
    service.updateCronJob.mockRejectedValueOnce(new Error('db offline'))

    const response = await PATCH(patchRequest({ name: 'Updated' }), {
      params: Promise.resolve({ id: 'cj_1' }),
    })

    expect(response.status).toBe(500)
  })
})
