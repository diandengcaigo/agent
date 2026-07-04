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
  createCronJob: vi.fn(),
}))

vi.mock('@/server/cron-service', () => service)

import { POST } from './route'

describe('/api/cron-jobs', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 400 for invalid schedules', async () => {
    service.createCronJob.mockRejectedValueOnce(
      new service.CronServiceError('Invalid schedule: nope', 'CRON_INVALID_SCHEDULE'),
    )

    const response = await POST(
      new Request('http://localhost/api/cron-jobs', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Daily',
          schedule: '5 min',
          prompt: 'Ping',
          skillIds: [],
          agentId: 'ag_1',
          conversationId: 'conv_1',
        }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(400)
  })

  it('returns 500 for unexpected creation failures', async () => {
    service.createCronJob.mockRejectedValueOnce(new Error('db offline'))

    const response = await POST(
      new Request('http://localhost/api/cron-jobs', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Daily',
          schedule: '5 min',
          prompt: 'Ping',
          skillIds: [],
          agentId: 'ag_1',
          conversationId: 'conv_1',
        }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(500)
  })
})
