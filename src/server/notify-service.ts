/**
 * Notification service — L3 Application Service for multi-channel notifications.
 *
 * Dispatches run completion/error/cron events to configured channels.
 * Channels: webhook (POST), email (SMTP), feishu (webhook), telegram (bot API).
 */
import { createHmac } from 'node:crypto'
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { NotificationChannelRow } from '@/db/schema'
import { sendSmtpMail } from '@/server/smtp-client'

export type NotificationEventType = 'run.complete' | 'run.failed' | 'cron.triggered' | 'webhook.received'

interface NotificationEvent {
  type: NotificationEventType
  title: string
  body: string
  conversationId?: string
  runId?: string
}

interface NotificationChannelConfig {
  url?: string
  secret?: string
  email?: string
  token?: string
  chat_id?: string
  enabledEvents?: NotificationEventType[]
}

function getChannelConfig(channel: NotificationChannelRow): NotificationChannelConfig {
  return channel.config as NotificationChannelConfig
}

export async function listChannels(): Promise<NotificationChannelRow[]> {
  return db.query.notificationChannels.findMany({ where: eq(schema.notificationChannels.enabled, true) })
}

export async function sendNotification(
  channelId: string,
  event: NotificationEvent,
): Promise<boolean> {
  const channel = await db.query.notificationChannels.findFirst({
    where: eq(schema.notificationChannels.id, channelId),
  })

  if (!channel || !channel.enabled) return false

  const enabledEvents = getChannelConfig(channel).enabledEvents ?? []
  if (enabledEvents.length > 0 && !enabledEvents.includes(event.type)) return false

  try {
    switch (channel.type) {
      case 'webhook':
        return await sendWebhook(channel, event)
      case 'feishu':
        return await sendFeishu(channel, event)
      case 'telegram':
        return await sendTelegram(channel, event)
      case 'email':
        return await sendEmail(channel, event)
      default:
        console.warn(`[notify] unknown channel type: ${channel.type}`)
        return false
    }
  } catch (err) {
    console.warn(`[notify] failed to send ${event.type} via ${channel.name}`, err)
    return false
  }
}

export async function broadcastToMatchingChannels(
  events: NotificationEventType[],
  message: { title: string; body: string; conversationId?: string; runId?: string },
): Promise<void> {
  const channels = await listChannels()
  for (const ch of channels) {
    for (const evt of events) {
      void sendNotification(ch.id, { type: evt, ...message }).catch(() => undefined)
    }
  }
}

// ─── channel-specific senders ──────────────────────────────────

async function sendWebhook(channel: NotificationChannelRow, event: NotificationEvent): Promise<boolean> {
  const config = getChannelConfig(channel)
  const url = config.url
  if (!url) return false

  const secret = config.secret
  const payload = JSON.stringify({
    type: event.type,
    title: event.title,
    body: event.body,
    conversationId: event.conversationId,
    runId: event.runId,
    timestamp: Date.now(),
  })
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (secret) {
    const signature = createHmac('sha256', secret).update(payload).digest('hex')
    headers['X-Webhook-Signature'] = signature
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: payload,
    signal: AbortSignal.timeout(10_000),
  })

  return res.ok
}

async function sendFeishu(channel: NotificationChannelRow, event: NotificationEvent): Promise<boolean> {
  const url = getChannelConfig(channel).url
  if (!url) return false

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      msg_type: 'interactive',
      card: {
        header: { title: { tag: 'plain_text', content: event.title } },
        elements: [{ tag: 'div', text: { tag: 'plain_text', content: event.body.slice(0, 500) } }],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  })

  return res.ok
}

async function sendTelegram(channel: NotificationChannelRow, event: NotificationEvent): Promise<boolean> {
  const config = getChannelConfig(channel)
  const token = config.token
  const chatId = config.chat_id
  if (!token || !chatId) return false

  const text = `*${event.title}*\n${event.body}`
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
    signal: AbortSignal.timeout(10_000),
  })

  return res.ok
}

async function sendEmail(channel: NotificationChannelRow, event: NotificationEvent): Promise<boolean> {
  const config = getChannelConfig(channel)
  const recipient = config.email
  if (!recipient) return false

  const smtp = readSmtpEnv()
  if (!smtp) {
    console.warn('[notify] email channel skipped because SMTP is not configured')
    return false
  }

  try {
    await sendSmtpMail(
      smtp,
      {
        from: smtp.from,
        to: [recipient],
        subject: `[AgentHub] ${event.title}`,
        text: buildEmailText(channel.name, event),
      },
    )
    return true
  } catch (err) {
    console.warn(`[notify] failed to send email via ${channel.name}`, err)
    return false
  }
}

function readSmtpEnv():
  | {
      host: string
      port: number
      secure: boolean
      from: string
      username?: string
      password?: string
      heloHost?: string
      timeoutMs?: number
    }
  | null {
  const host = process.env.SMTP_HOST?.trim() ?? ''
  const from = process.env.SMTP_FROM?.trim() ?? ''
  if (!host || !from) return null

  const secure = parseBooleanEnv(process.env.SMTP_SECURE) ?? false
  const portEnv = process.env.SMTP_PORT?.trim()
  const port = portEnv ? Number.parseInt(portEnv, 10) : secure ? 465 : 587
  if (!Number.isFinite(port) || port <= 0) return null

  return {
    host,
    port,
    secure,
    from,
    username: process.env.SMTP_USER?.trim() || undefined,
    password: process.env.SMTP_PASS?.trim() || undefined,
    heloHost: process.env.SMTP_HELO_HOST?.trim() || undefined,
    timeoutMs: parseIntOrUndefined(process.env.SMTP_TIMEOUT_MS),
  }
}

function buildEmailText(channelName: string, event: NotificationEvent): string {
  const lines = [
    `Channel: ${channelName}`,
    `Event: ${event.type}`,
    `Title: ${event.title}`,
  ]
  if (event.conversationId) lines.push(`Conversation: ${event.conversationId}`)
  if (event.runId) lines.push(`Run: ${event.runId}`)
  lines.push('', event.body)
  return lines.join('\n')
}

function parseBooleanEnv(value: string | undefined): boolean | undefined {
  if (!value) return undefined
  const normalized = value.trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false
  return undefined
}

function parseIntOrUndefined(value: string | undefined): number | undefined {
  if (!value) return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}
