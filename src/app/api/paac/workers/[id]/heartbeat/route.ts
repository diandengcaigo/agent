import { NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import { heartbeatPaacWorkerNode } from '@/server/paac-worker-registry'

const BodySchema = z.object({
  status: z.enum(['online', 'busy', 'standby', 'offline']).optional(),
  capabilityTags: z.array(z.string().min(1)).optional(),
  leaseOwner: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, { params }: RouteContext): Promise<Response> {
  const { id } = await params
  const parsed = BodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid worker heartbeat body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const worker = await heartbeatPaacWorkerNode(id, parsed.data)
    return NextResponse.json({ worker })
  } catch (error) {
    return workerHeartbeatErrorResponse(error, 'Failed to heartbeat worker')
  }
}

function workerHeartbeatErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
