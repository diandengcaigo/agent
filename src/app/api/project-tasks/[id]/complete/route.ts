import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  completeProjectTask,
  PaacTaskServiceError,
} from '@/server/paac-task-service'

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
    return NextResponse.json({ error: 'Invalid task completion body' }, { status: 400 })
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
      return NextResponse.json({ error: err.code }, { status })
    }
    console.error('[project-tasks/complete] failed to complete task', err)
    return NextResponse.json({ error: 'Failed to complete project task' }, { status: 500 })
  }
}
