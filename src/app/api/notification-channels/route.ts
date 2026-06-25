/**
 * GET /api/notification-channels — list channels
 * POST /api/notification-channels — create channel
 */
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db, schema } from '@/db/client'
import { listChannels } from '@/server/notify-service'

export async function GET() {
  try {
    const channels = await listChannels()
    return NextResponse.json(channels.map(c => ({ id: c.id, name: c.name, type: c.type, enabled: c.enabled })))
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
