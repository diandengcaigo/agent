import { describe, expect, it, vi } from 'vitest'

const dbMocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  update: vi.fn(),
  set: vi.fn(),
  where: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      notificationChannels: {
        findFirst: dbMocks.findFirst,
      },
    },
    update: dbMocks.update,
  },
  schema: {
    notificationChannels: {},
  },
}))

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
    dbMocks.findFirst.mockResolvedValueOnce(undefined)

    const response = await PATCH(jsonRequest({ name: 'Updated' }), {
      params: Promise.resolve({ id: 'nc_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Notification channel not found: nc_missing' })
  })

  it('updates an existing channel', async () => {
    dbMocks.findFirst.mockResolvedValueOnce({
      id: 'nc_1',
      name: 'Old',
      enabled: true,
      config: {},
    })
    dbMocks.update.mockReturnValue({ set: dbMocks.set })
    dbMocks.set.mockReturnValue({ where: dbMocks.where })
    dbMocks.where.mockResolvedValueOnce(undefined)

    const response = await PATCH(
      jsonRequest({ name: 'Updated', config: { url: 'https://hooks.example.com' }, enabled: false }),
      { params: Promise.resolve({ id: 'nc_1' }) },
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(dbMocks.set).toHaveBeenCalledWith({
      name: 'Updated',
      config: { url: 'https://hooks.example.com' },
      enabled: false,
    })
  })
})
