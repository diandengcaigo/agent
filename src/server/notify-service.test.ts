import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

// Mock global fetch for HTTP-based notification channels
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { broadcastToMatchingChannels, listChannels, sendNotification } from './notify-service'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  mockFetch.mockReset()
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

function seedChannel(overrides: Partial<{
  id: string; name: string; type: string; config: Record<string, unknown>; enabled: boolean
}> = {}) {
  const now = Date.now()
  const id = overrides.id ?? `nc_${Math.random().toString(36).slice(2, 10)}`
  const name = overrides.name ?? 'Test Channel'
  const type = overrides.type ?? 'webhook'
  const config = overrides.config ?? { url: 'https://example.com/webhook' }
  const enabled = overrides.enabled ?? true

  sqliteMem.prepare(
    `INSERT INTO notification_channels (id, name, type, config, enabled, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, name, type, JSON.stringify(config), enabled ? 1 : 0, now)
  return { id, name, type, config }
}

describe('notify-service', () => {
  describe('listChannels', () => {
    it('returns empty array when no channels exist', async () => {
      const channels = await listChannels()
      expect(channels).toEqual([])
    })

    it('returns only enabled channels', async () => {
      seedChannel({ id: 'nc_enabled_1', name: 'Webhook 1', enabled: true })
      seedChannel({ id: 'nc_disabled', name: 'Disabled Channel', enabled: false })
      seedChannel({ id: 'nc_enabled_2', name: 'Webhook 2', enabled: true })

      const channels = await listChannels()
      expect(channels.length).toBe(2)
      expect(channels.map((c) => c.name).sort()).toEqual(['Webhook 1', 'Webhook 2'])
    })

    it('returns all enabled channels', async () => {
      seedChannel({ id: 'nc_1', name: 'First', enabled: true })
      seedChannel({ id: 'nc_2', name: 'Second', enabled: true })
      seedChannel({ id: 'nc_3', name: 'Third', enabled: true })

      const channels = await listChannels()
      expect(channels.length).toBe(3)
    })
  })

  describe('sendNotification', () => {
    it('returns false for non-existent channel', async () => {
      const result = await sendNotification('nc_nonexistent', {
        type: 'run.complete',
        title: 'Test',
        body: 'Test body',
      })
      expect(result).toBe(false)
    })

    it('returns false for disabled channel', async () => {
      seedChannel({ id: 'nc_disabled', name: 'Disabled', enabled: false })

      const result = await sendNotification('nc_disabled', {
        type: 'run.complete',
        title: 'Test',
        body: 'Test body',
      })
      expect(result).toBe(false)
    })

    describe('webhook channel', () => {
      it('sends a POST request with JSON payload', async () => {
        seedChannel({
          id: 'nc_webhook',
          name: 'Webhook Channel',
          type: 'webhook',
          config: { url: 'https://hooks.example.com/notify', secret: 'mysecret' },
        })

        mockFetch.mockResolvedValueOnce({ ok: true })

        const result = await sendNotification('nc_webhook', {
          type: 'run.complete',
          title: 'Run Finished',
          body: 'The agent run completed successfully.',
          conversationId: 'conv_123',
          runId: 'run_456',
        })

        expect(result).toBe(true)
        expect(mockFetch).toHaveBeenCalledTimes(1)
        expect(mockFetch).toHaveBeenCalledWith(
          'https://hooks.example.com/notify',
          expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({
              'Content-Type': 'application/json',
              'X-Hub-Signature-256': 'sha256=mysecret',
            }),
          }),
        )
      })

      it('returns false when fetch fails', async () => {
        seedChannel({
          id: 'nc_webhook',
          type: 'webhook',
          config: { url: 'https://hooks.example.com/notify' },
        })

        mockFetch.mockRejectedValueOnce(new Error('Network error'))

        const result = await sendNotification('nc_webhook', {
          type: 'run.failed',
          title: 'Run Failed',
          body: 'Something went wrong',
        })

        expect(result).toBe(false)
      })

      it('returns false when response is not ok', async () => {
        seedChannel({
          id: 'nc_webhook',
          type: 'webhook',
          config: { url: 'https://hooks.example.com/notify' },
        })

        mockFetch.mockResolvedValueOnce({ ok: false, status: 500 })

        const result = await sendNotification('nc_webhook', {
          type: 'run.complete',
          title: 'Test',
          body: 'Test',
        })

        expect(result).toBe(false)
      })

      it('returns false when url is missing', async () => {
        seedChannel({
          id: 'nc_webhook',
          type: 'webhook',
          config: {},
        })

        const result = await sendNotification('nc_webhook', {
          type: 'run.complete',
          title: 'Test',
          body: 'Test',
        })

        expect(result).toBe(false)
      })
    })

    describe('feishu channel', () => {
      it('sends a feishu interactive card', async () => {
        seedChannel({
          id: 'nc_feishu',
          name: 'Feishu Bot',
          type: 'feishu',
          config: { url: 'https://open.feishu.cn/open-apis/bot/v2/hook/xxx' },
        })

        mockFetch.mockResolvedValueOnce({ ok: true })

        const result = await sendNotification('nc_feishu', {
          type: 'run.complete',
          title: 'Build Complete',
          body: 'The build has completed successfully.',
        })

        expect(result).toBe(true)
        expect(mockFetch).toHaveBeenCalledTimes(1)
        const [url, options] = mockFetch.mock.calls[0]
        expect(url).toBe('https://open.feishu.cn/open-apis/bot/v2/hook/xxx')
        const body = JSON.parse(options.body)
        expect(body.msg_type).toBe('interactive')
        expect(body.card.header.title.content).toBe('Build Complete')
      })

      it('returns false when feishu url is missing', async () => {
        seedChannel({
          id: 'nc_feishu',
          type: 'feishu',
          config: {},
        })

        const result = await sendNotification('nc_feishu', {
          type: 'run.complete',
          title: 'Test',
          body: 'Test',
        })

        expect(result).toBe(false)
      })
    })

    describe('telegram channel', () => {
      it('sends a telegram message', async () => {
        seedChannel({
          id: 'nc_telegram',
          name: 'Telegram Bot',
          type: 'telegram',
          config: { token: 'bot123:abc', chat_id: '-100456' },
        })

        mockFetch.mockResolvedValueOnce({ ok: true })

        const result = await sendNotification('nc_telegram', {
          type: 'cron.triggered',
          title: 'Cron Job',
          body: 'Scheduled task executed.',
        })

        expect(result).toBe(true)
        expect(mockFetch).toHaveBeenCalledTimes(1)
        const [url, options] = mockFetch.mock.calls[0]
        expect(url).toBe('https://api.telegram.org/botbot123:abc/sendMessage')
        const body = JSON.parse(options.body)
        expect(body.chat_id).toBe('-100456')
        expect(body.parse_mode).toBe('Markdown')
      })

      it('returns false when token is missing', async () => {
        seedChannel({
          id: 'nc_telegram',
          type: 'telegram',
          config: { chat_id: '-100456' },
        })

        const result = await sendNotification('nc_telegram', {
          type: 'cron.triggered',
          title: 'Test',
          body: 'Test',
        })

        expect(result).toBe(false)
      })

      it('returns false when chat_id is missing', async () => {
        seedChannel({
          id: 'nc_telegram',
          type: 'telegram',
          config: { token: 'bot123:abc' },
        })

        const result = await sendNotification('nc_telegram', {
          type: 'cron.triggered',
          title: 'Test',
          body: 'Test',
        })

        expect(result).toBe(false)
      })
    })

    describe('email channel', () => {
      it('returns false for email (not yet implemented)', async () => {
        seedChannel({
          id: 'nc_email',
          type: 'email',
          config: { email: 'test@example.com' },
        })

        const result = await sendNotification('nc_email', {
          type: 'run.complete',
          title: 'Test',
          body: 'Test',
        })

        expect(result).toBe(false)
      })
    })

    describe('event filtering', () => {
      it('skips notification when event type is not in enabledEvents', async () => {
        seedChannel({
          id: 'nc_filtered',
          type: 'webhook',
          config: {
            url: 'https://hooks.example.com/notify',
            enabledEvents: ['run.failed'],
          },
        })

        mockFetch.mockResolvedValueOnce({ ok: true })

        const result = await sendNotification('nc_filtered', {
          type: 'run.complete',
          title: 'Test',
          body: 'Test',
        })

        expect(result).toBe(false)
        expect(mockFetch).not.toHaveBeenCalled()
      })

      it('sends when event type is in enabledEvents', async () => {
        seedChannel({
          id: 'nc_filtered',
          type: 'webhook',
          config: {
            url: 'https://hooks.example.com/notify',
            enabledEvents: ['run.failed'],
          },
        })

        mockFetch.mockResolvedValueOnce({ ok: true })

        const result = await sendNotification('nc_filtered', {
          type: 'run.failed',
          title: 'Run Failed',
          body: 'Error details.',
        })

        expect(result).toBe(true)
        expect(mockFetch).toHaveBeenCalledTimes(1)
      })

      it('sends when enabledEvents is empty (all events allowed)', async () => {
        seedChannel({
          id: 'nc_all_events',
          type: 'webhook',
          config: {
            url: 'https://hooks.example.com/notify',
            enabledEvents: [],
          },
        })

        mockFetch.mockResolvedValueOnce({ ok: true })

        const result = await sendNotification('nc_all_events', {
          type: 'webhook.received',
          title: 'Webhook',
          body: 'Received.',
        })

        expect(result).toBe(true)
        expect(mockFetch).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('broadcastToMatchingChannels', () => {
    it('sends to all enabled channels', async () => {
      seedChannel({
        id: 'nc_bc_1',
        name: 'BC Channel 1',
        type: 'webhook',
        config: { url: 'https://hooks.example.com/1' },
      })
      seedChannel({
        id: 'nc_bc_2',
        name: 'BC Channel 2',
        type: 'webhook',
        config: { url: 'https://hooks.example.com/2' },
      })

      mockFetch.mockResolvedValue({ ok: true })

      await broadcastToMatchingChannels(
        ['run.complete'],
        { title: 'Broadcast', body: 'Hello from broadcast' },
      )

      // Give async sends a moment
      await new Promise((r) => setTimeout(r, 100))

      expect(mockFetch).toHaveBeenCalledTimes(2)
    })

    it('does not send to disabled channels', async () => {
      seedChannel({
        id: 'nc_enabled',
        name: 'Enabled',
        type: 'webhook',
        config: { url: 'https://hooks.example.com/enabled' },
        enabled: true,
      })
      seedChannel({
        id: 'nc_disabled',
        name: 'Disabled',
        type: 'webhook',
        config: { url: 'https://hooks.example.com/disabled' },
        enabled: false,
      })

      mockFetch.mockResolvedValue({ ok: true })

      await broadcastToMatchingChannels(
        ['run.complete'],
        { title: 'Test', body: 'Test' },
      )

      await new Promise((r) => setTimeout(r, 100))

      expect(mockFetch).toHaveBeenCalledTimes(1)
    })

    it('handles empty channels gracefully', async () => {
      await expect(
        broadcastToMatchingChannels(
          ['run.complete'],
          { title: 'Test', body: 'Test' },
        ),
      ).resolves.toBeUndefined()

      expect(mockFetch).not.toHaveBeenCalled()
    })
  })
})
