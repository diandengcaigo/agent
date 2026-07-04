import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  recordWorldObservation,
  reconcileWorldState,
  upsertDesiredWorldState,
  WorldStateServiceError,
} from '@/server/world-state-service'

const JsonObjectSchema = z.record(z.string(), z.unknown())

const CreateWorldStateBody = z.object({
  subjectType: z.string().min(1),
  subjectKey: z.string().min(1),
  desiredState: JsonObjectSchema,
  observedState: JsonObjectSchema.optional(),
  driftReason: z.string().nullable().optional(),
  expectedVersion: z.number().int().positive().optional(),
})

const UpdateWorldStateBody = z.object({
  subjectType: z.string().min(1),
  subjectKey: z.string().min(1),
  observedState: JsonObjectSchema,
  driftReason: z.string().nullable().optional(),
  expectedVersion: z.number().int().positive().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const snapshot = await reconcileWorldState(id)
  return NextResponse.json({ ...snapshot, snapshot })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = CreateWorldStateBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid world state body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const item = await upsertDesiredWorldState(id, parsed.data)
    const reconciliation = await reconcileWorldState(id)
    return NextResponse.json({ item, reconciliation, snapshot: reconciliation }, { status: 201 })
  } catch (err) {
    return worldStateErrorResponse(err, 'Failed to create world state item')
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = UpdateWorldStateBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid world state update body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const item = await recordWorldObservation(id, parsed.data)
    const reconciliation = await reconcileWorldState(id)
    return NextResponse.json({ item, reconciliation, snapshot: reconciliation })
  } catch (err) {
    return worldStateErrorResponse(err, 'Failed to update world state item')
  }
}

function worldStateErrorResponse(err: unknown, fallback: string) {
  if (err instanceof WorldStateServiceError) {
    const status =
      err.code === 'WORLD_STATE_PROJECT_NOT_FOUND' || err.code === 'WORLD_STATE_NOT_FOUND'
        ? 404
        : err.code === 'WORLD_STATE_VERSION_CONFLICT'
          ? 409
          : 400
    return NextResponse.json({ error: err.message, code: err.code }, { status })
  }
  console.error('[projects/world-state] request failed', err)
  return NextResponse.json({ error: fallback }, { status: 500 })
}
