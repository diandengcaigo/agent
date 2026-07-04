import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createProjectTask,
  listProjectTasks,
  PaacTaskServiceError,
} from '@/server/paac-task-service'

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
  return NextResponse.json({ tasks })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = CreateTaskBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid project task body' }, { status: 400 })
  }

  try {
    const task = await createProjectTask({ projectId: id, ...body.data })
    return NextResponse.json({ task }, { status: 201 })
  } catch (err) {
    if (err instanceof PaacTaskServiceError) {
      return NextResponse.json(
        { error: err.code },
        {
          status:
            err.code === 'PAAC_TASK_PROJECT_NOT_FOUND'
              ? 404
              : err.code === 'PAAC_TASK_INVALID_INPUT'
                ? 400
                : 500,
        },
      )
    }
    console.error('[projects/tasks] failed to create task', err)
    return NextResponse.json({ error: 'Failed to create project task' }, { status: 500 })
  }
}
