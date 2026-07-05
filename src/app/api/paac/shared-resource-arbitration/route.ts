import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createSharedResourceReservation,
  getSharedResourceArbitrationGraph,
  releaseSharedResourceReservation,
  renewSharedResourceReservation,
} from '@/server/shared-resource-arbitration-service'
import { AppError } from '@/server/app-error'

const ResourceType = z.enum(['worktree', 'db_migration', 'browser_session', 'cloud_resource', 'api_quota'])
const ScopeType = z.enum(['project', 'conversation', 'workflow', 'task', 'agent'])

const CreateBody = z.object({
  projectId: z.string().min(1),
  scopeType: ScopeType,
  scopeKey: z.string().min(1),
  resourceType: ResourceType,
  resourceKey: z.string().min(1),
  ownerId: z.string().min(1),
  budgetUnits: z.number().int().positive().optional(),
  leaseMs: z.number().int().positive().optional(),
  reason: z.string().nullable().optional(),
})

const RenewBody = z.object({
  id: z.string().min(1),
  leaseMs: z.number().int().positive().optional(),
  reason: z.string().nullable().optional(),
})

const ReleaseBody = z.object({
  id: z.string().min(1),
  reason: z.string().nullable().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const resourceType = req.nextUrl.searchParams.get('resourceType')
    const parsedType = resourceType ? ResourceType.safeParse(resourceType) : null
    if (resourceType && !parsedType?.success) {
      return NextResponse.json({ error: 'Invalid resourceType' }, { status: 400 })
    }

    const graph = await getSharedResourceArbitrationGraph(parsedType?.success ? parsedType.data : undefined)
    return NextResponse.json(graph)
  } catch (err) {
    return sharedResourceErrorResponse(err, 'Failed to load shared resource arbitration graph')
  }
}

export async function POST(req: NextRequest) {
  const parsed = CreateBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid shared resource arbitration body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const reservation = await createSharedResourceReservation(parsed.data)
    const graph = await getSharedResourceArbitrationGraph(parsed.data.resourceType)
    return NextResponse.json({ reservation, graph }, { status: 201 })
  } catch (err) {
    return sharedResourceErrorResponse(err, 'Failed to create shared resource reservation')
  }
}

export async function PATCH(req: NextRequest) {
  const parsed = RenewBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid shared resource renew body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const reservation = await renewSharedResourceReservation(parsed.data)
    const graph = await getSharedResourceArbitrationGraph(reservation.resourceType)
    return NextResponse.json({ reservation, graph })
  } catch (err) {
    return sharedResourceErrorResponse(err, 'Failed to renew shared resource reservation')
  }
}

export async function DELETE(req: NextRequest) {
  const parsed = ReleaseBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid shared resource release body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const reservation = await releaseSharedResourceReservation(parsed.data)
    const graph = await getSharedResourceArbitrationGraph(reservation.resourceType)
    return NextResponse.json({ reservation, graph })
  } catch (err) {
    return sharedResourceErrorResponse(err, 'Failed to release shared resource reservation')
  }
}

function sharedResourceErrorResponse(err: unknown, fallback: string) {
  if (err instanceof AppError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status })
  }
  if (err instanceof Error) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
  console.error('[paac/shared-resource-arbitration] request failed', err)
  return NextResponse.json({ error: fallback }, { status: 500 })
}
