import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  workerHeartbeat,
  WorkerRegistryServiceError,
} from '@/server/worker-registry-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const HeartbeatBody = z.object({
  cpuPercent: z.number().min(0).max(100).optional(),
  memoryUsedMb: z.number().min(0).optional(),
  status: z.enum(['online', 'busy', 'standby', 'offline', 'private']).optional(),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = HeartbeatBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const worker = await workerHeartbeat(id, parsed.data)
    return NextResponse.json({ worker })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = err instanceof WorkerRegistryServiceError && err.code === 'WORKER_NOT_FOUND' ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
