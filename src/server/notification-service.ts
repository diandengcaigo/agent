/**
 * Notification Service — V2.4 通知服务
 *
 * 发送多通道通知（桌面、PWA、webhook 等），
 * 并写入 notification_events 表记录所有通知事件。
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { NotificationEventRow } from '@/db/schema'

// ─── ID helpers ────────────────────────────────────────────────

function newNotificationEventId() {
  return `nev_${Math.random().toString(36).slice(2, 10)}`
}

// ─── Notification event types ──────────────────────────────────

export type NotificationEventType =
  | 'run.complete'
  | 'run.failed'
  | 'cron.triggered'
  | 'webhook.received'
  | 'system.alert'
  | 'deployment.complete'
  | 'review.required'

// ─── Send notification ─────────────────────────────────────────

export interface SendNotificationArgs {
  eventType: NotificationEventType
  title: string
  body: string
  projectId?: string | null
  channel?: string
}

/**
 * 发送通知并写入 notification_events 表。
 * 根据通道类型分发到不同渠道。
 */
export async function sendNotification(
  eventType: NotificationEventType,
  title: string,
  body: string,
  projectId?: string | null,
): Promise<NotificationEventRow> {
  const now = Date.now()
  const id = newNotificationEventId()

  // 写入通知事件记录
  await db.insert(schema.notificationEvents).values({
    id,
    project_id: projectId ?? null,
    event_type: eventType,
    channel: 'all',
    title,
    body: body ?? null,
    status: 'pending',
    delivered_at: null,
    created_at: now,
  })

  // 发送桌面通知
  try {
    await sendDesktopNotification(title, body)
  } catch {
    // 桌面通知失败不阻塞流程
  }

  // 发送 PWA 通知
  try {
    await sendPwaNotification(title, body)
  } catch {
    // PWA 通知失败不阻塞流程
  }

  // 更新为已投递
  await db
    .update(schema.notificationEvents)
    .set({
      status: 'delivered',
      delivered_at: Date.now(),
    })
    .where(eq(schema.notificationEvents.id, id))

  const row = await db.query.notificationEvents.findFirst({
    where: eq(schema.notificationEvents.id, id),
  })
  return row as unknown as NotificationEventRow
}

// ─── Desktop notification (Electron) ──────────────────────────

/**
 * 发送 Electron 桌面通知。
 * 在 Electron 环境中通过 Notification API 发送。
 */
export async function sendDesktopNotification(
  title: string,
  body: string,
): Promise<void> {
  // 检查是否在 Electron 环境
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return
  }

  // 请求权限（如果尚未授权）
  if (Notification.permission === 'default') {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return
  }

  if (Notification.permission === 'granted') {
    new Notification(title, {
      body,
      icon: '/favicon.ico',
      silent: false,
    })
  }
}

// ─── PWA / Browser push notification ──────────────────────────

/**
 * 发送 PWA 浏览器推送通知。
 * 使用 Web Push API 或 Service Worker 注册来推送。
 */
export async function sendPwaNotification(
  title: string,
  body: string,
): Promise<void> {
  // 检查 Service Worker 支持
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return
  }

  try {
    const registration = await navigator.serviceWorker.ready
    // 通过 Service Worker 显示通知
    // ServiceWorkerRegistration.showNotification accepts NotificationOptions
    await registration.showNotification(title, {
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: `agenthub-${Date.now()}`,
      renotify: true,
      requireInteraction: true,
    } as NotificationOptions)
  } catch {
    // Service Worker 不可用则跳过
  }
}

// ─── Query notification events ─────────────────────────────────

/**
 * 查询通知事件列表。
 */
export async function listNotificationEvents(
  limit = 50,
  offset = 0,
): Promise<NotificationEventRow[]> {
  const rows = await db.query.notificationEvents.findMany({
    orderBy: (t, { desc }) => [desc(t.created_at)],
    limit,
    offset,
  })
  return rows as unknown as NotificationEventRow[]
}

/**
 * 根据项目 ID 查询通知事件。
 */
export async function getNotificationEventsByProject(
  projectId: string,
  limit = 50,
): Promise<NotificationEventRow[]> {
  const rows = await db.query.notificationEvents.findMany({
    where: eq(schema.notificationEvents.project_id, projectId),
    orderBy: (t, { desc }) => [desc(t.created_at)],
    limit,
  })
  return rows as unknown as NotificationEventRow[]
}
