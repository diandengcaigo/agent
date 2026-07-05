/**
 * Webhook Service — L3 Application Service for external webhook reception.
 *
 * Handles webhook subscription CRUD, HMAC-SHA256 signature verification,
 * and asynchronous agent run spawning on webhook events.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import type { WebhookSubscriptionRow, WebhookEventRow } from '@/db/schema'

export class WebhookServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'WEBHOOK_SUBSCRIPTION_NAME_TAKEN'
      | 'WEBHOOK_SUBSCRIPTION_PATH_TAKEN'
      | 'WEBHOOK_SUBSCRIPTION_NOT_FOUND'
      | 'WEBHOOK_EVENT_ROW_MISSING',
  ) {
    super(message)
    this.name = 'WebhookServiceError'
  }
}

// ─── ID helpers ────────────────────────────────────────────────
function newSubscriptionId() {
  return `wh_${Math.random().toString(36).slice(2, 10)}`
}

function newWebhookEventId() {
  return `we_${Math.random().toString(36).slice(2, 10)}`
}

function newTriggerMessageId() {
  return `msg_${Math.random().toString(36).slice(2, 10)}`
}

export class WebhookServiceError extends AppError {}

function conflict(message: string): never {
  throw new WebhookServiceError(message, 'WEBHOOK_CONFLICT', 409)
}

function notFound(message: string): never {
  throw new WebhookServiceError(message, 'WEBHOOK_NOT_FOUND', 404)
}

function invariant(message: string): never {
  throw new WebhookServiceError(message, 'WEBHOOK_INVARIANT', 500)
}

// ─── Signature verification ───────────────────────────────────

/**
 * Verify a webhook payload signature using HMAC-SHA256.
 * Timing-safe comparison to prevent timing attacks.
 */
export function verifyWebhookSignature(
  secret: string,
  payload: string,
  signature: string,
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

// ─── CRUD: Subscriptions ──────────────────────────────────────

export interface CreateSubscriptionArgs {
  name: string
  path: string
  secret: string
  prompt: string
  skillIds?: string[]
  agentId: string
  conversationId: string
  enabled?: boolean
}

export async function createSubscription(
  args: CreateSubscriptionArgs,
): Promise<WebhookSubscriptionRow> {
  // Validate name uniqueness (handled by DB unique constraint, but we catch early)
  const existing = await db.query.webhookSubscriptions.findFirst({
    where: eq(schema.webhookSubscriptions.name, args.name),
  })
  if (existing) conflict(`Webhook subscription name already taken: ${args.name}`)

  const existingPath = await db.query.webhookSubscriptions.findFirst({
    where: eq(schema.webhookSubscriptions.path, args.path),
  })
  if (existingPath) conflict(`Webhook path already taken: ${args.path}`)

  const id = newSubscriptionId()
  const now = Date.now()

  const row = {
    id,
    name: args.name,
    path: args.path,
    secret: args.secret,
    prompt: args.prompt,
    skillIds: args.skillIds ?? [],
    agentId: args.agentId,
    conversationId: args.conversationId,
    enabled: args.enabled ?? true,
    createdAt: now,
  }

  await db.insert(schema.webhookSubscriptions).values(row)
  return row as unknown as WebhookSubscriptionRow
}

export async function deleteSubscription(id: string): Promise<void> {
  const deleted = await db
    .delete(schema.webhookSubscriptions)
    .where(eq(schema.webhookSubscriptions.id, id))
    .returning({ id: schema.webhookSubscriptions.id })

  if (deleted.length === 0) {
    notFound(`Webhook subscription not found: ${id}`)
  }
}

// ─── Webhook event handling ───────────────────────────────────

/**
 * Handle an incoming webhook event:
 *  1. Create a webhook_events record with status 'received'
 *  2. Update to 'processing'
 *  3. Create a user message in the subscription's conversation
 *  4. Spawn an AgentRunner run
 *  5. Update event status to 'completed' or 'failed'
 *
 * Returns immediately after queuing the run — does not await completion.
 */
export async function handleWebhookEvent(
  subscriptionId: string,
  payload: string,
): Promise<WebhookEventRow> {
  // Resolve subscription
  const sub = await db.query.webhookSubscriptions.findFirst({
    where: eq(schema.webhookSubscriptions.id, subscriptionId),
  })
  if (!sub) notFound(`Webhook subscription not found: ${subscriptionId}`)

  // Create event record
  const eventId = newWebhookEventId()
  const now = Date.now()

  await db.insert(schema.webhookEvents).values({
    id: eventId,
    subscriptionId: sub.id,
    payload,
    status: 'received',
    createdAt: now,
  })

  // Fire-and-forget: spawn agent run asynchronously
  spawnWebhookRun(sub.id, eventId, payload).catch((err) => {
    console.warn(
      `[webhook-service] async run spawn failed for event ${eventId}:`,
      err instanceof Error ? err.message : String(err),
    )
  })

  const event = await db.query.webhookEvents.findFirst({
    where: eq(schema.webhookEvents.id, eventId),
  })
  if (!event) invariant('Event insert succeeded but row missing')
  return event
}

/**
 * Internal: spawn an AgentRunner run for a webhook event.
 * Updates the webhook event status throughout.
 */
async function spawnWebhookRun(
  subscriptionId: string,
  eventId: string,
  payload: string,
): Promise<void> {
  try {
    // Mark processing
    await db
      .update(schema.webhookEvents)
      .set({ status: 'processing' })
      .where(eq(schema.webhookEvents.id, eventId))

    // Resolve subscription again (may have been deleted)
    const sub = await db.query.webhookSubscriptions.findFirst({
      where: eq(schema.webhookSubscriptions.id, subscriptionId),
    })
    if (!sub) {
      await db
        .update(schema.webhookEvents)
        .set({ status: 'failed' })
        .where(eq(schema.webhookEvents.id, eventId))
      return
    }

    // Verify conversation exists
    const conv = await db.query.conversations.findFirst({
      where: eq(schema.conversations.id, sub.conversationId),
    })
    if (!conv) {
      await db
        .update(schema.webhookEvents)
        .set({ status: 'failed' })
        .where(eq(schema.webhookEvents.id, eventId))
      return
    }

    // Verify agent exists
    const agent = await db.query.agents.findFirst({
      where: eq(schema.agents.id, sub.agentId),
    })
    if (!agent) {
      await db
        .update(schema.webhookEvents)
        .set({ status: 'failed' })
        .where(eq(schema.webhookEvents.id, eventId))
      return
    }

    // Build a prompt from subscription template + payload
    const resolvedPrompt = `${sub.prompt}\n\nWebhook payload: ${payload}`

    // Create trigger message
    const now = Date.now()
    const messageId = newTriggerMessageId()
    await db.insert(schema.messages).values({
      id: messageId,
      conversationId: sub.conversationId,
      role: 'user',
      parts: [{ type: 'text', content: resolvedPrompt }],
      status: 'complete',
      mentionedAgentIds: [sub.agentId],
      parentMessageId: null,
      createdAt: now,
    })

    // Update conversation timestamp
    await db
      .update(schema.conversations)
      .set({ updatedAt: now })
      .where(eq(schema.conversations.id, sub.conversationId))

    // Spawn agent run
    const { AgentRunner } = await import('@/server/agent-runner')
    const { runId, promise: runPromise } = AgentRunner.run({
      agentId: sub.agentId,
      conversationId: sub.conversationId,
      triggerMessageId: messageId,
      overridePrompt: resolvedPrompt,
    })

    // Persist run ID
    await db
      .update(schema.webhookEvents)
      .set({ runId, status: 'processing' })
      .where(eq(schema.webhookEvents.id, eventId))

    // Track completion async
    runPromise
      .then(() =>
        db
          .update(schema.webhookEvents)
          .set({ status: 'completed' })
          .where(eq(schema.webhookEvents.id, eventId)),
      )
      .catch((err) => {
        console.warn(
          `[webhook-service] run ${runId} failed for event ${eventId}:`,
          err instanceof Error ? err.message : String(err),
        )
        db.update(schema.webhookEvents)
          .set({ status: 'failed' })
          .where(eq(schema.webhookEvents.id, eventId))
          .catch(() => {})
      })
  } catch (err) {
    console.warn(
      `[webhook-service] spawnWebhookRun error for event ${eventId}:`,
      err instanceof Error ? err.message : String(err),
    )
    try {
      await db
        .update(schema.webhookEvents)
        .set({ status: 'failed' })
        .where(eq(schema.webhookEvents.id, eventId))
    } catch {
      // Best effort
    }
  }
}
