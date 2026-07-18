import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  completeProjectTask,
  PaacTaskServiceError,
} from '@/server/paac-task-service'
import { taskRouteError } from '@/server/project-task-route-errors'

const CompleteBody = z.object({
  expectedVersion: z.number().int(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = CompleteBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return taskRouteError('VALIDATION_ERROR', 'Invalid task completion body', 400, { issues: body.error.flatten() })
  }

  try {
    const task = await completeProjectTask(id, body.data)
    return NextResponse.json({ task })
  } catch (err) {
    if (err instanceof PaacTaskServiceError) {
      const status =
        err.code === 'PAAC_TASK_NOT_FOUND'
          ? 404
          : err.code === 'PAAC_TASK_VERSION_CONFLICT'
            ? 409
            : err.code === 'PAAC_TASK_INVALID_INPUT'
            ? 400
            : 500
      return taskRouteError(
        err.code === 'PAAC_TASK_NOT_FOUND'
          ? 'NOT_FOUND'
          : err.code === 'PAAC_TASK_VERSION_CONFLICT'
            ? 'VERSION_CONFLICT'
            : err.code === 'PAAC_TASK_INVALID_INPUT'
              ? 'VALIDATION_ERROR'
              : 'UNKNOWN_ERROR',
        err.code,
        status,
        { domainCode: err.code },
      )
    }
    console.error('[project-tasks/complete] failed to complete task', err)
    return taskRouteError('UNKNOWN_ERROR', 'Failed to complete project task', 500)
  }
}
