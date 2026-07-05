import { NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import { routePaacWorkerTask, getPaacWorkerRouterSummary } from '@/server/paac-worker-router'

const BodySchema = z.object({
  projectId: z.string().min(1),
  workerId: z.string().min(1),
  leaseMs: z.number().int().positive().optional(),
  worktreeLeaseMs: z.number().int().positive().optional(),
})

export async function GET(request: Request): Promise<Response> {
  const searchParams = new URL(request.url).searchParams
  const projectId = searchParams.get('projectId')
  const workerId = searchParams.get('workerId')
  if (!projectId) {
    return NextResponse.json({ error: 'Missing projectId' }, { status: 400 })
  }
  try {
    return NextResponse.json(await getPaacWorkerRouterSummary(projectId, workerId))
  } catch (error) {
    return workerRouterErrorResponse(error, 'Failed to load worker router summary')
  }
}

export async function POST(request: Request): Promise<Response> {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid worker router body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    return NextResponse.json(await routePaacWorkerTask(parsed.data))
  } catch (error) {
    return workerRouterErrorResponse(error, 'Failed to route worker task')
  }
}

function workerRouterErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    const message = error.message
    const status = /Project not found/i.test(message) ? 404 : /Worker not found/i.test(message) ? 404 : /offline/i.test(message) ? 409 : 500
    return NextResponse.json({ error: message }, { status })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
