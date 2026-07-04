import { NextResponse } from 'next/server'

import { CronServiceError, triggerCronJob } from '@/server/cron-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

/** POST /api/cron-jobs/:id/run — Manually trigger a cron job */
export async function POST(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params

  try {
    const result = await triggerCronJob(id)
    return NextResponse.json(result, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[cron-jobs] run POST error:', message)
    if (err instanceof CronServiceError && err.code === 'CRON_JOB_NOT_FOUND') {
      return NextResponse.json({ error: message }, { status: 404 })
    }
    if (err instanceof CronServiceError && (err.code === 'CRON_CONVERSATION_NOT_FOUND' || err.code === 'CRON_AGENT_NOT_FOUND')) {
      return NextResponse.json({ error: message }, { status: 409 })
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
