import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  claimReadyProjectTask,
  PaacTaskServiceError,
} from '@/server/paac-task-service'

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
    return NextResponse.json({ error: 'Invalid task claim body' }, { status: 400 })
  }

  try {
    const task = await claimReadyProjectTask({ projectId: id, ...body.data })
    if (!task) return new NextResponse(null, { status: 204 })
    return NextResponse.json({ task })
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
    console.error('[projects/tasks/claim] failed to claim task', err)
    return NextResponse.json({ error: 'Failed to claim project task' }, { status: 500 })
  }
}
