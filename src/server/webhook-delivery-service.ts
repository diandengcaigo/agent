/**
 * Webhook Delivery Service — V2.4 Webhook 投递服务
 *
 * 投递 Webhook 事件到订阅的目标 URL，
 * 写入 webhook_deliveries 表记录投递结果。
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { WebhookDeliveryRow } from '@/db/schema'

// ─── ID helpers ────────────────────────────────────────────────

function newDeliveryId() {
  return `wd_${Math.random().toString(36).slice(2, 10)}`
}

// ─── Signature verification ────────────────────────────────────

/**
 * HMAC-SHA256 签名验证。
 * 使用 timing-safe 比较防止时序攻击。
 */
export function verifySignature(
  payload: string,
  signature: string,
  secret: string,
): boolean {
  try {
    const hmac = createHmac('sha256', secret)
    hmac.update(payload)
    const expected = hmac.digest('hex')
    const expectedBuf = Buffer.from(expected, 'utf8')
    const sigBuf = Buffer.from(signature, 'utf8')

    if (expectedBuf.length !== sigBuf.length) return false
    return timingSafeEqual(expectedBuf, sigBuf)
  } catch {
    return false
  }
}

// ─── Webhook delivery ──────────────────────────────────────────

export interface WebhookDeliveryEvent {
  type: string
  title: string
  body: string
  conversationId?: string
  runId?: string
  projectId?: string
  timestamp: number
}

/**
 * 投递 Webhook 事件到订阅的目标。
 * 1. 查找订阅
 * 2. 按签名计算 payload HMAC
 * 3. POST 到订阅 URL
 * 4. 写入 webhook_deliveries 表
 */
export async function deliverWebhook(
  subscriptionId: string,
  event: WebhookDeliveryEvent,
): Promise<WebhookDeliveryRow> {
  const sub = await db.query.webhookSubscriptions.findFirst({
    where: eq(schema.webhookSubscriptions.id, subscriptionId),
  })

  if (!sub) {
    throw new Error(`Webhook subscription not found: ${subscriptionId}`)
  }

  if (!sub.enabled) {
    throw new Error(`Webhook subscription is disabled: ${subscriptionId}`)
  }

  const now = Date.now()
  const deliveryId = newDeliveryId()

  // 构建 payload
  const payload = JSON.stringify(event)
  const payloadHash = createHmac('sha256', sub.secret).update(payload).digest('hex')

  // 创建投递记录
  await db.insert(schema.webhookDeliveries).values({
    id: deliveryId,
    subscription_id: sub.id,
    event_id: event.type,
    payload_hash: payloadHash,
    status: 'pending',
    attempts: 0,
    last_error: null,
    created_at: now,
  })

  // 发送 webhook
  try {
    const signature = createHmac('sha256', sub.secret).update(payload).digest('hex')
    const res = await fetch(sub.path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
        'X-Webhook-Timestamp': String(now),
      },
      body: payload,
      signal: AbortSignal.timeout(30_000),
    })

    const attempts = 1
    if (res.ok) {
      await db
        .update(schema.webhookDeliveries)
        .set({
          status: 'delivered',
          attempts,
        })
        .where(eq(schema.webhookDeliveries.id, deliveryId))
    } else {
      const errorText = await res.text().catch(() => 'Unknown error')
      await db
        .update(schema.webhookDeliveries)
        .set({
          status: 'failed',
          attempts,
          last_error: `HTTP ${res.status}: ${errorText.slice(0, 500)}`,
        })
        .where(eq(schema.webhookDeliveries.id, deliveryId))
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err)
    await db
      .update(schema.webhookDeliveries)
      .set({
        status: 'failed',
        attempts: 1,
        last_error: errorMsg.slice(0, 500),
      })
      .where(eq(schema.webhookDeliveries.id, deliveryId))
  }

  const row = await db.query.webhookDeliveries.findFirst({
    where: eq(schema.webhookDeliveries.id, deliveryId),
  })
  return row as unknown as WebhookDeliveryRow
}

// ─── Query ──────────────────────────────────────────────────────

/**
 * 查询 Webhook 投递记录。
 */
export async function listDeliveries(
  subscriptionId?: string,
  limit = 50,
): Promise<WebhookDeliveryRow[]> {
  const where = subscriptionId
    ? eq(schema.webhookDeliveries.subscription_id, subscriptionId)
    : undefined

  const rows = await db.query.webhookDeliveries.findMany({
    where,
    orderBy: (t, { desc }) => [desc(t.created_at)],
    limit,
  })
  return rows as unknown as WebhookDeliveryRow[]
}
