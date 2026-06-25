/**
 * Notification service — L3 Application Service for multi-channel notifications.
 *
 * Dispatches run completion/error/cron events to configured channels.
 * Channels: webhook (POST), email (SMTP stub), feishu (webhook), telegram (bot API).
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { NotificationChannelRow } from '@/db/schema'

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
        console.log(`[notify] email channel not yet implemented for ${channel.name}`)
        return false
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
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (secret) headers['X-Hub-Signature-256'] = `sha256=${secret}`

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      type: event.type,
      title: event.title,
      body: event.body,
      conversationId: event.conversationId,
      runId: event.runId,
      timestamp: Date.now(),
    }),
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
