import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createProjectTask,
  listProjectTasks,
  PaacTaskServiceError,
} from '@/server/paac-task-service'
import { taskRouteError } from '@/server/project-task-route-errors'
import { toTaskBoardItem } from '@/server/roadmap-domain-projections'

const CreateTaskBody = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  kind: z.string().min(1).optional(),
  assigneeAgentId: z.string().min(1).optional().nullable(),
  dependsOnTaskIds: z.array(z.string().min(1)).optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const tasks = await listProjectTasks(id)
  return NextResponse.json({ tasks, boardItems: tasks.map(toTaskBoardItem) })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = CreateTaskBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return taskRouteError('VALIDATION_ERROR', 'Invalid project task body', 400, { issues: body.error.flatten() })
  }

  try {
    const task = await createProjectTask({ projectId: id, ...body.data })
    return NextResponse.json({ task }, { status: 201 })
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
    console.error('[projects/tasks] failed to create task', err)
    return taskRouteError('UNKNOWN_ERROR', 'Failed to create project task', 500)
  }
}
