import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import {
  getPaacWorkerRegistrySnapshot,
  registerPaacWorkerNode,
} from '@/server/paac-worker-registry'

const QuerySchema = z.object({
  includeStale: z.string().optional(),
})

const BodySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  status: z.enum(['online', 'busy', 'standby', 'offline']).optional(),
  capabilityTags: z.array(z.string().min(1)).optional(),
  leaseOwner: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
})

export async function GET(request: NextRequest): Promise<Response> {
  const parsed = QuerySchema.safeParse({
    includeStale: request.nextUrl.searchParams.get('includeStale') ?? undefined,
  })
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid worker registry query', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const snapshot = await getPaacWorkerRegistrySnapshot()
    return NextResponse.json(snapshot)
  } catch (error) {
    return workerRegistryErrorResponse(error, 'Failed to load worker registry snapshot')
  }
}

export async function POST(request: NextRequest): Promise<Response> {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid worker registry body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const worker = await registerPaacWorkerNode(parsed.data)
    const snapshot = await getPaacWorkerRegistrySnapshot()
    return NextResponse.json({ worker, snapshot }, { status: 201 })
  } catch (error) {
    return workerRegistryErrorResponse(error, 'Failed to register worker')
  }
}

function workerRegistryErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
