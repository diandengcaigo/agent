import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import { getPaacWorkerRouterSummary, routePaacWorkerTask } from '@/server/paac-worker-router'

const BodySchema = z.object({
  workerId: z.string().min(1),
})

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(request: NextRequest, ctx: RouteContext): Promise<Response> {
  const { id } = await ctx.params
  const workerId = new URL(request.url).searchParams.get('workerId')?.trim() ?? undefined

  try {
    return NextResponse.json(await getPaacWorkerRouterSummary(id, workerId))
  } catch (error) {
    return projectWorkerConsoleErrorResponse(error, 'Failed to load project worker console summary')
  }
}

export async function POST(request: NextRequest, ctx: RouteContext): Promise<Response> {
  const { id } = await ctx.params
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid project worker console body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    return NextResponse.json(await routePaacWorkerTask({ projectId: id, workerId: parsed.data.workerId }))
  } catch (error) {
    return projectWorkerConsoleErrorResponse(error, 'Failed to route worker task for project')
  }
}

function projectWorkerConsoleErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    const status = /Project not found/i.test(error.message)
      ? 404
      : /Worker not found/i.test(error.message)
        ? 404
        : /offline/i.test(error.message)
          ? 409
          : 500
    return NextResponse.json({ error: error.message }, { status })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
