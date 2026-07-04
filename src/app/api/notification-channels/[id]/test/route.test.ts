import { describe, expect, it, vi, beforeEach } from 'vitest'

const serviceMocks = vi.hoisted(() => ({
  sendNotification: vi.fn(),
  db: {
    query: {
      notificationChannels: {
        findFirst: vi.fn(),
      },
    },
  },
}))

vi.mock('@/server/notify-service', () => ({
  sendNotification: serviceMocks.sendNotification,
}))
vi.mock('@/db/client', () => ({
  db: serviceMocks.db,
  schema: {
    notificationChannels: {
      id: 'id',
    },
  },
}))

import { POST } from './route'

describe('/api/notification-channels/[id]/test', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 200 when delivery succeeds', async () => {
    serviceMocks.db.query.notificationChannels.findFirst.mockResolvedValueOnce({ enabled: true })
    serviceMocks.sendNotification.mockResolvedValueOnce(true)

    const response = await POST(new Request('http://localhost/api/notification-channels/nc_1/test'), {
      params: Promise.resolve({ id: 'nc_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(serviceMocks.sendNotification).toHaveBeenCalledWith(
      'nc_1',
      expect.objectContaining({
        type: 'run.complete',
        title: 'AgentHub test notification',
        body: 'This is a management-page delivery test.',
      }),
    )
  })

  it('returns 404 when the channel is missing', async () => {
    serviceMocks.db.query.notificationChannels.findFirst.mockResolvedValueOnce(null)

    const response = await POST(new Request('http://localhost/api/notification-channels/nc_missing/test'), {
      params: Promise.resolve({ id: 'nc_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Notification channel not found: nc_missing' })
  })

  it('returns 409 when the channel is disabled', async () => {
    serviceMocks.db.query.notificationChannels.findFirst.mockResolvedValueOnce({ enabled: false })

    const response = await POST(new Request('http://localhost/api/notification-channels/nc_disabled/test'), {
      params: Promise.resolve({ id: 'nc_disabled' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'Notification channel disabled: nc_disabled' })
  })

  it('returns 502 when delivery fails', async () => {
    serviceMocks.db.query.notificationChannels.findFirst.mockResolvedValueOnce({ enabled: true })
    serviceMocks.sendNotification.mockResolvedValueOnce(false)

    const response = await POST(new Request('http://localhost/api/notification-channels/nc_1/test'), {
      params: Promise.resolve({ id: 'nc_1' }),
    })

    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: 'Notification delivery failed' })
  })
})
