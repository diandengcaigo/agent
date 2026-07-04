import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { createServer } from 'node:net'
import { createHmac } from 'node:crypto'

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
        const [url, options] = mockFetch.mock.calls[0]
        expect(url).toBe('https://hooks.example.com/notify')
        expect(options.method).toBe('POST')
        expect(options.headers).toEqual(
          expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Webhook-Signature': createHmac('sha256', 'mysecret')
              .update(options.body as string)
              .digest('hex'),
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
      it('sends an email through SMTP', async () => {
        const transcript: string[] = []
        let authStage: 'none' | 'user' | 'pass' = 'none'
        let inData = false
        let collectedData = ''

        const server = createServer((socket) => {
          socket.write('220 localhost ESMTP ready\r\n')
          let buffer = ''

          socket.on('data', (chunk) => {
            buffer += chunk.toString('utf8')
            let newlineIndex = buffer.indexOf('\r\n')
            while (newlineIndex >= 0) {
              const line = buffer.slice(0, newlineIndex)
              buffer = buffer.slice(newlineIndex + 2)
              transcript.push(line)

              if (inData) {
                if (line === '.') {
                  inData = false
                  socket.write('250 queued\r\n')
                } else {
                  collectedData += `${line}\n`
                }
                newlineIndex = buffer.indexOf('\r\n')
                continue
              }

              if (authStage === 'user') {
                authStage = 'pass'
                socket.write('334 UGFzc3dvcmQ6\r\n')
                newlineIndex = buffer.indexOf('\r\n')
                continue
              }

              if (authStage === 'pass') {
                authStage = 'none'
                socket.write('235 2.7.0 Authentication successful\r\n')
                newlineIndex = buffer.indexOf('\r\n')
                continue
              }

              if (line.startsWith('EHLO ')) {
                socket.write('250-localhost\r\n250 AUTH LOGIN\r\n')
              } else if (line === 'AUTH LOGIN') {
                authStage = 'user'
                socket.write('334 VXNlcm5hbWU6\r\n')
              } else if (line.startsWith('MAIL FROM:')) {
                socket.write('250 2.1.0 OK\r\n')
              } else if (line.startsWith('RCPT TO:')) {
                socket.write('250 2.1.5 OK\r\n')
              } else if (line === 'DATA') {
                inData = true
                socket.write('354 End data with <CR><LF>.<CR><LF>\r\n')
              } else if (line === 'QUIT') {
                socket.write('221 Bye\r\n')
                socket.end()
              }

              newlineIndex = buffer.indexOf('\r\n')
            }
          })
        })

        await new Promise<void>((resolve) => {
          server.listen(0, '127.0.0.1', resolve)
        })
        const address = server.address()
        if (!address || typeof address === 'string') {
          throw new Error('SMTP test server failed to bind')
        }

        const previousEnv = {
          SMTP_HOST: process.env.SMTP_HOST,
          SMTP_PORT: process.env.SMTP_PORT,
          SMTP_SECURE: process.env.SMTP_SECURE,
          SMTP_USER: process.env.SMTP_USER,
          SMTP_PASS: process.env.SMTP_PASS,
          SMTP_FROM: process.env.SMTP_FROM,
          SMTP_HELO_HOST: process.env.SMTP_HELO_HOST,
          SMTP_TIMEOUT_MS: process.env.SMTP_TIMEOUT_MS,
        }

        process.env.SMTP_HOST = '127.0.0.1'
        process.env.SMTP_PORT = String(address.port)
        process.env.SMTP_SECURE = 'false'
        process.env.SMTP_USER = 'mailer'
        process.env.SMTP_PASS = 'secret'
        process.env.SMTP_FROM = 'AgentHub <no-reply@example.com>'
        process.env.SMTP_HELO_HOST = 'agenthub.local'
        process.env.SMTP_TIMEOUT_MS = '2000'

        try {
          seedChannel({
            id: 'nc_email',
            name: 'Email',
            type: 'email',
            config: { email: 'test@example.com' },
          })

          const result = await sendNotification('nc_email', {
            type: 'run.complete',
            title: 'Build Complete',
            body: 'The build finished successfully.',
            conversationId: 'conv_123',
            runId: 'run_456',
          })

          expect(result).toBe(true)
          expect(transcript).toContain('EHLO agenthub.local')
          expect(transcript).toContain('AUTH LOGIN')
          expect(transcript).toContain(Buffer.from('mailer', 'utf8').toString('base64'))
          expect(transcript).toContain(Buffer.from('secret', 'utf8').toString('base64'))
          expect(transcript).toContain('MAIL FROM:<no-reply@example.com>')
          expect(transcript).toContain('RCPT TO:<test@example.com>')
          expect(collectedData).toContain('Subject: [AgentHub] Build Complete')
          expect(collectedData).toContain('Conversation: conv_123')
          expect(collectedData).toContain('Run: run_456')
        } finally {
          server.close()
          process.env.SMTP_HOST = previousEnv.SMTP_HOST
          process.env.SMTP_PORT = previousEnv.SMTP_PORT
          process.env.SMTP_SECURE = previousEnv.SMTP_SECURE
          process.env.SMTP_USER = previousEnv.SMTP_USER
          process.env.SMTP_PASS = previousEnv.SMTP_PASS
          process.env.SMTP_FROM = previousEnv.SMTP_FROM
          process.env.SMTP_HELO_HOST = previousEnv.SMTP_HELO_HOST
          process.env.SMTP_TIMEOUT_MS = previousEnv.SMTP_TIMEOUT_MS
        }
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
