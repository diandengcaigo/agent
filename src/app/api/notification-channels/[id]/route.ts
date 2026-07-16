/**
 * PATCH /api/notification-channels/[id] — update or toggle channel
 */
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import {
  NotificationChannelServiceError,
  updateNotificationChannel,
} from '@/server/notification-channel-service'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    const updated = await updateNotificationChannel(id, {
      name: body.name,
      config: body.config,
      enabled: body.enabled,
    })
    return NextResponse.json({ ok: true, channel: updated })
  } catch (err) {
    console.warn('[api/notification-channels] update failed', err)
    if (err instanceof NotificationChannelServiceError && err.code === 'NOTIFICATION_CHANNEL_NOT_FOUND') {
      return NextResponse.json({ error: `Notification channel not found: ${id}` }, { status: 404 })
    }
    return NextResponse.json({ error: 'Failed to update channel' }, { status: 500 })
  }
}
