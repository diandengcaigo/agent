import { NextRequest, NextResponse } from 'next/server'
import { desc } from 'drizzle-orm'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { CronServiceError, createCronJob } from '@/server/cron-service'

/** GET /api/cron-jobs — List all cron jobs, newest first */
export async function GET() {
  try {
    const jobs = await db.query.cronJobs.findMany({
      orderBy: [desc(schema.cronJobs.createdAt)],
    })
    return NextResponse.json({ jobs })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[cron-jobs] GET error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const CreateBody = z.object({
  name: z.string().min(1).max(128),
  schedule: z.string().min(1).max(32),
  prompt: z.string().min(1),
  skillIds: z.array(z.string()).default([]),
  agentId: z.string().min(1),
  conversationId: z.string().min(1),
  enabled: z.boolean().optional(),
})

/** POST /api/cron-jobs — Create a new cron job */
export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const job = await createCronJob({
      name: parsed.data.name,
      schedule: parsed.data.schedule,
      prompt: parsed.data.prompt,
      skillIds: parsed.data.skillIds,
      agentId: parsed.data.agentId,
      conversationId: parsed.data.conversationId,
      enabled: parsed.data.enabled,
    })
    return NextResponse.json({ job }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[cron-jobs] POST error:', message)
    if (err instanceof CronServiceError && err.code === 'CRON_INVALID_SCHEDULE') {
      return NextResponse.json({ error: message }, { status: 400 })
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
