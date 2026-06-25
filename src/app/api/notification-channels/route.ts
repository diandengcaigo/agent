/**
 * GET /api/notification-channels — list channels
 * POST /api/notification-channels — create channel
 */
import { NextResponse } from 'next/server'

import { db, schema } from '@/db/client'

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
    const body = await req.json()
    const id = `nc_${Math.random().toString(36).slice(2, 10)}`
    await db.insert(schema.notificationChannels).values({
      id,
      name: body.name,
      type: body.type,
      config: body.config ?? {},
      enabled: body.enabled ?? true,
      createdAt: Date.now(),
    })
    return NextResponse.json({ id }, { status: 201 })
  } catch (err) {
    console.warn('[api/notification-channels] create failed', err)
    return NextResponse.json({ error: 'Failed to create channel' }, { status: 500 })
  }
}
