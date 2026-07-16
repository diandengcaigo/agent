import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const dbMocks = vi.hoisted(() => ({
  findMany: vi.fn(),
}))

const service = vi.hoisted(() => ({
  createNotificationChannel: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      notificationChannels: {
        findMany: dbMocks.findMany,
      },
    },
  },
  schema: {
    notificationChannels: {},
  },
}))

vi.mock('@/server/notification-channel-service', () => service)

import { GET, POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/notification-channels', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

type ChannelCreateBody = {
  name: string
  type: 'webhook' | 'feishu' | 'email' | 'telegram'
  config: Record<string, unknown>
  enabled?: boolean
}

const createCases: Array<[string, ChannelCreateBody, ChannelCreateBody['config']]> = [
  [
    'webhook',
    {
      name: 'Webhook',
      type: 'webhook',
      config: { url: 'https://hooks.example.com/notify', secret: 'secret-1' },
    },
    { url: 'https://hooks.example.com/notify', secret: 'secret-1' },
  ],
  [
    'feishu',
    {
      name: 'Feishu',
      type: 'feishu',
      config: { url: 'https://open.feishu.cn/open-apis/bot/v2/hook/xxx' },
      enabled: false,
    },
    { url: 'https://open.feishu.cn/open-apis/bot/v2/hook/xxx' },
  ],
  [
    'email',
    {
      name: 'Email',
      type: 'email',
      config: { email: 'alerts@example.com' },
    },
    { email: 'alerts@example.com' },
  ],
  [
    'telegram',
    {
      name: 'Telegram',
      type: 'telegram',
      config: { token: 'bot123:abc', chat_id: '-100456' },
    },
    { token: 'bot123:abc', chat_id: '-100456' },
  ],
]

describe('/api/notification-channels', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('lists channels with derived flags', async () => {
    dbMocks.findMany.mockResolvedValue([
      {
        id: 'nc_webhook',
        name: 'Webhook',
        type: 'webhook',
        enabled: true,
        config: { url: 'https://hooks.example.com/notify', secret: 'topsecret' },
      },
      {
        id: 'nc_email',
        name: 'Email',
        type: 'email',
        enabled: false,
        config: { email: 'ops@example.com' },
      },
    ])

    const response = await GET()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual([
      {
        id: 'nc_webhook',
        name: 'Webhook',
        type: 'webhook',
        enabled: true,
        hasSecret: true,
        hasTarget: true,
      },
      {
        id: 'nc_email',
        name: 'Email',
        type: 'email',
        enabled: false,
        hasSecret: false,
        hasTarget: true,
      },
    ])
  })

  it('rejects invalid create bodies', async () => {
    const response = await POST(jsonRequest({
      name: '',
      type: 'webhook',
      config: { url: '' },
    }))

    expect(response.status).toBe(400)
  })

  it.each(createCases)('creates a %s channel', async (_label, body, config) => {
    service.createNotificationChannel.mockResolvedValueOnce({
      id: 'nc_12345678',
    })

    const response = await POST(jsonRequest(body))

    expect(response.status).toBe(201)
    expect(service.createNotificationChannel).toHaveBeenCalledWith({
      name: body.name,
      type: body.type,
      config,
      enabled: body.enabled ?? true,
    })
    await expect(response.json()).resolves.toEqual({ id: 'nc_12345678' })
  })
})
