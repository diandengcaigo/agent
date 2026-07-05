import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'

import { statusForErrorMessage } from '@/server/api-error'
import { sendNotification } from '@/server/notify-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params

  const channel = await db.query.notificationChannels.findFirst({
    where: eq(schema.notificationChannels.id, id),
  })
  if (!channel) {
    return NextResponse.json({ error: `Notification channel not found: ${id}` }, { status: 404 })
  }
  if (!channel.enabled) {
    return NextResponse.json({ error: `Notification channel disabled: ${id}` }, { status: 409 })
  }

  try {
    const ok = await sendNotification(id, {
      type: 'run.complete',
      title: 'AgentHub test notification',
      body: 'This is a management-page delivery test.',
    })
    if (!ok) {
      return NextResponse.json({ error: 'Notification delivery failed' }, { status: 502 })
    }
    return NextResponse.json({ ok })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[api/notification-channels/test] failed', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
