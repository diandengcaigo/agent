/**
 * GET /api/notification-channels — list channels
 * POST /api/notification-channels — create channel
 */
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'

const CreateBody = z.discriminatedUnion('type', [
  z.object({
    name: z.string().min(1),
    type: z.literal('webhook'),
    config: z.object({
      url: z.string().min(1),
      secret: z.string().min(1).optional(),
    }),
    enabled: z.boolean().optional(),
  }),
  z.object({
    name: z.string().min(1),
    type: z.literal('feishu'),
    config: z.object({
      url: z.string().min(1),
    }),
    enabled: z.boolean().optional(),
  }),
  z.object({
    name: z.string().min(1),
    type: z.literal('email'),
    config: z.object({
      email: z.string().email(),
    }),
    enabled: z.boolean().optional(),
  }),
  z.object({
    name: z.string().min(1),
    type: z.literal('telegram'),
    config: z.object({
      token: z.string().min(1),
      chat_id: z.string().min(1),
    }),
    enabled: z.boolean().optional(),
  }),
])

export async function GET() {
  try {
    const channels = await db.query.notificationChannels.findMany()
    return NextResponse.json(channels.map(c => ({
      id: c.id,
      name: c.name,
      type: c.type,
      enabled: c.enabled,
      hasSecret: Boolean(c.config.secret),
      hasTarget: Boolean(c.config.url ?? c.config.email ?? c.config.chat_id),
    })))
  } catch (err) {
    console.warn('[api/notification-channels] list failed', err)
    return NextResponse.json({ error: 'Failed to list channels' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const raw = await req.json().catch(() => null)
    const parsed = CreateBody.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
    }
    const id = `nc_${Math.random().toString(36).slice(2, 10)}`
    await db.insert(schema.notificationChannels).values({
      id,
      name: parsed.data.name,
      type: parsed.data.type,
      config: parsed.data.config,
      enabled: parsed.data.enabled ?? true,
      createdAt: Date.now(),
    })
    return NextResponse.json({ id }, { status: 201 })
  } catch (err) {
    console.warn('[api/notification-channels] create failed', err)
    return NextResponse.json({ error: 'Failed to create channel' }, { status: 500 })
  }
}
