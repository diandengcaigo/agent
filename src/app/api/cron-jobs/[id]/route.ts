import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { CronServiceError, deleteCronJob, updateCronJob } from '@/server/cron-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const PatchBody = z
  .object({
    name: z.string().min(1).max(128).optional(),
    schedule: z.string().min(1).max(32).optional(),
    prompt: z.string().min(1).optional(),
    skillIds: z.array(z.string()).optional(),
    agentId: z.string().min(1).optional(),
    conversationId: z.string().min(1).optional(),
    enabled: z.boolean().optional(),
  })
  .strict()

/** PATCH /api/cron-jobs/:id — Update a cron job */
export async function PATCH(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = PatchBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const job = await updateCronJob(id, parsed.data)
    return NextResponse.json({ job })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[cron-jobs] PATCH error:', message)
    if (err instanceof CronServiceError && err.code === 'CRON_INVALID_SCHEDULE') {
      return NextResponse.json({ error: message }, { status: 400 })
    }
    if (err instanceof CronServiceError && err.code === 'CRON_JOB_NOT_FOUND') {
      return NextResponse.json({ error: message }, { status: 404 })
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

/** DELETE /api/cron-jobs/:id — Delete a cron job */
export async function DELETE(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    await deleteCronJob(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[cron-jobs] DELETE error:', message)
    if (err instanceof CronServiceError && err.code === 'CRON_JOB_NOT_FOUND') {
      return NextResponse.json({ error: message }, { status: 404 })
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
