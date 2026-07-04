import { describe, expect, it, vi } from 'vitest'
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
  triggerCronJob: vi.fn(),
}))

vi.mock('@/server/cron-service', () => service)

import { POST } from './route'

describe('/api/cron-jobs/:id/run', () => {
  it('returns 404 when the job is missing', async () => {
    service.triggerCronJob.mockRejectedValueOnce(
      new service.CronServiceError('Cron job not found: cj_missing', 'CRON_JOB_NOT_FOUND'),
    )

    const response = await POST(
      new Request('http://localhost/api/cron-jobs/cj_missing/run', { method: 'POST' }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'cj_missing' }) },
    )

    expect(response.status).toBe(404)
  })

  it('returns 409 when conversation or agent dependencies are missing', async () => {
    service.triggerCronJob.mockRejectedValueOnce(
      new service.CronServiceError('Conversation not found: conv_missing', 'CRON_CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(
      new Request('http://localhost/api/cron-jobs/cj_1/run', { method: 'POST' }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'cj_1' }) },
    )

    expect(response.status).toBe(409)
  })
})
