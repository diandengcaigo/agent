import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  handleWebhookEvent,
  verifyWebhookSignature,
} from '@/server/webhook-service'
import { db, schema } from '@/db/client'
import { eq } from 'drizzle-orm'

interface RouteContext {
  params: Promise<{ name: string }>
}

/**
 * POST /api/webhooks/:name
 *
 * External webhook reception endpoint. Validates HMAC-SHA256 signature,
 * creates an event record, and asynchronously spawns an agent run.
 * Returns 200 immediately — the agent run proceeds in the background.
 */
export async function POST(req: NextRequest, ctx: RouteContext) {
  const { name } = await ctx.params

  // Read raw body as text for signature verification
  const body = await req.text().catch(() => null)
  if (!body) {
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  // Look up subscription by path (name)
  const sub = await db.query.webhookSubscriptions.findFirst({
    where: eq(schema.webhookSubscriptions.path, name),
  })

  if (!sub) {
    return NextResponse.json({ error: 'Webhook not found' }, { status: 404 })
  }

  if (!sub.enabled) {
    return NextResponse.json({ error: 'Webhook disabled' }, { status: 403 })
  }

  // Verify signature
  const signature = req.headers.get('x-webhook-signature') ?? ''
  if (!verifyWebhookSignature(sub.secret, body, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  // Handle webhook event (async, fire-and-forget)
  try {
    const event = await handleWebhookEvent(sub.id, body)
    return NextResponse.json({ ok: true, eventId: event.id }, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn(`[webhooks] event handling error for ${name}:`, message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
