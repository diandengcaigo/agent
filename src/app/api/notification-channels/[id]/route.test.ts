import { describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  updateNotificationChannel: vi.fn(),
  NotificationChannelServiceError: class NotificationChannelServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'NOTIFICATION_CHANNEL_NOT_FOUND',
    ) {
      super(message)
      this.name = 'NotificationChannelServiceError'
    }
  },
}))

vi.mock('@/server/notification-channel-service', () => service)

import { PATCH } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/notification-channels/nc_1', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/notification-channels/:id', () => {
  it('returns 404 when the channel is missing', async () => {
    service.updateNotificationChannel.mockRejectedValueOnce(
      new service.NotificationChannelServiceError(
        'Notification channel not found: nc_missing',
        'NOTIFICATION_CHANNEL_NOT_FOUND',
      ),
    )

    const response = await PATCH(jsonRequest({ name: 'Updated' }), {
      params: Promise.resolve({ id: 'nc_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Notification channel not found: nc_missing' })
  })

  it('updates an existing channel', async () => {
    service.updateNotificationChannel.mockResolvedValueOnce({
      id: 'nc_1',
      name: 'Updated',
      enabled: false,
      config: { url: 'https://hooks.example.com' },
    })

    const response = await PATCH(
      jsonRequest({ name: 'Updated', config: { url: 'https://hooks.example.com' }, enabled: false }),
      { params: Promise.resolve({ id: 'nc_1' }) },
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      ok: true,
      channel: {
        id: 'nc_1',
        name: 'Updated',
        enabled: false,
        config: { url: 'https://hooks.example.com' },
      },
    })
    expect(service.updateNotificationChannel).toHaveBeenCalledWith('nc_1', {
      name: 'Updated',
      config: { url: 'https://hooks.example.com' },
      enabled: false,
    })
  })
})
