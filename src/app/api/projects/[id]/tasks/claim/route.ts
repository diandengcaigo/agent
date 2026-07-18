import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  claimReadyProjectTask,
  PaacTaskServiceError,
} from '@/server/paac-task-service'
import { taskRouteError } from '@/server/project-task-route-errors'

const ClaimBody = z.object({
  leaseOwner: z.string().min(1),
  leaseMs: z.number().int().positive().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = ClaimBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return taskRouteError('VALIDATION_ERROR', 'Invalid task claim body', 400, { issues: body.error.flatten() })
  }

  try {
    const task = await claimReadyProjectTask({ projectId: id, ...body.data })
    if (!task) return new NextResponse(null, { status: 204 })
    return NextResponse.json({ task })
  } catch (err) {
    if (err instanceof PaacTaskServiceError) {
      return taskRouteError(
        err.code === 'PAAC_TASK_PROJECT_NOT_FOUND'
          ? 'NOT_FOUND'
          : err.code === 'PAAC_TASK_INVALID_INPUT'
            ? 'VALIDATION_ERROR'
            : 'UNKNOWN_ERROR',
        err.code,
        err.code === 'PAAC_TASK_PROJECT_NOT_FOUND'
          ? 404
          : err.code === 'PAAC_TASK_INVALID_INPUT'
            ? 400
            : 500,
        { domainCode: err.code },
      )
    }
    console.error('[projects/tasks/claim] failed to claim task', err)
    return taskRouteError('UNKNOWN_ERROR', 'Failed to claim project task', 500)
  }
}
