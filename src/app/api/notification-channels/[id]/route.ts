/**
 * PATCH /api/notification-channels/[id] — update or toggle channel
 */
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db, schema } from '@/db/client'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    const current = await db.query.notificationChannels.findFirst({
      where: eq(schema.notificationChannels.id, id),
    })
    if (!current) {
      return NextResponse.json({ error: `Notification channel not found: ${id}` }, { status: 404 })
    }
    await db.update(schema.notificationChannels).set({
      name: body.name,
      config: body.config,
      enabled: body.enabled,
    }).where(eq(schema.notificationChannels.id, id))
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.warn('[api/notification-channels] update failed', err)
    return NextResponse.json({ error: 'Failed to update channel' }, { status: 500 })
  }
}
