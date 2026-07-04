import { NextResponse } from 'next/server'

import { statusForErrorMessage } from '@/server/api-error'
import { sendNotification } from '@/server/notify-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params

  try {
    const ok = await sendNotification(id, {
      type: 'run.complete',
      title: 'AgentHub test notification',
      body: 'This is a management-page delivery test.',
    })
    return NextResponse.json({ ok })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[api/notification-channels/test] failed', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
