import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  sendNotification,
  listNotificationEvents,
  getNotificationEventsByProject,
} from '@/server/notification-service'

/** GET /api/notifications —— 查询通知事件列表 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const projectId = url.searchParams.get('projectId')
  const limit = Math.min(Number(url.searchParams.get('limit')) || 50, 200)
  const offset = Number(url.searchParams.get('offset')) || 0

  try {
    let events
    if (projectId) {
      events = await getNotificationEventsByProject(projectId, limit)
    } else {
      events = await listNotificationEvents(limit, offset)
    }
    return NextResponse.json({ events })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const SendBody = z.object({
  eventType: z.enum([
    'run.complete',
    'run.failed',
    'cron.triggered',
    'webhook.received',
    'system.alert',
    'deployment.complete',
    'review.required',
  ]),
  title: z.string().min(1),
  body: z.string().default(''),
  projectId: z.string().nullable().optional(),
})

/** POST /api/notifications —— 发送通知 */
export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = SendBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const event = await sendNotification(
      parsed.data.eventType,
      parsed.data.title,
      parsed.data.body,
      parsed.data.projectId ?? null,
    )
    return NextResponse.json({ event }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
