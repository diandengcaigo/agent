import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  claimTask,
  WorkerRegistryServiceError,
} from '@/server/worker-registry-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const ClaimBody = z.object({
  taskId: z.string().min(1),
  projectId: z.string().optional(),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = ClaimBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const lease = await claimTask(id, parsed.data.taskId, parsed.data.projectId)
    return NextResponse.json({ lease }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof WorkerRegistryServiceError
        ? err.code === 'WORKER_NOT_FOUND'
          ? 404
          : err.code === 'WORKER_OFFLINE'
            ? 409
            : 500
        : 500
    return NextResponse.json({ error: message }, { status })
  }
}
