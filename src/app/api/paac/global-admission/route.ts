import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createGlobalAdmissionRequest,
  dispatchGlobalAdmissions,
  getGlobalAdmissionGraph,
  releaseGlobalAdmissionRequest,
  GlobalAdmissionServiceError,
} from '@/server/global-admission-service'

const RequestBody = z.object({
  action: z.enum(['request']).default('request'),
  projectId: z.string().min(1),
  scopeType: z.enum(['project', 'conversation', 'workflow', 'task', 'agent']),
  scopeKey: z.string().min(1),
  requesterId: z.string().min(1),
  resourceClass: z.string().min(1).optional(),
  priority: z.enum(['P0', 'P1', 'P2', 'P3']).optional(),
  requestedUnits: z.number().int().positive().optional(),
  reason: z.string().nullable().optional(),
  leaseMs: z.number().int().positive().optional(),
})

const DispatchBody = z.object({
  action: z.enum(['dispatch']).default('dispatch'),
  resourceClass: z.string().min(1).optional(),
  limit: z.number().int().positive().optional(),
  leaseMs: z.number().int().positive().optional(),
})

const ReleaseBody = z.object({
  action: z.enum(['release']).default('release'),
  id: z.string().min(1),
  reason: z.string().nullable().optional(),
})

export async function GET(req: Request) {
  const resourceClass = new URL(req.url).searchParams.get('resourceClass')?.trim() || 'global'
  const snapshot = await getGlobalAdmissionGraph(resourceClass)
  return NextResponse.json({ ...snapshot, snapshot })
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const parsed = RequestBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid global admission request body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const request = await createGlobalAdmissionRequest(parsed.data)
    return NextResponse.json({ request }, { status: 201 })
  } catch (err) {
    return globalAdmissionErrorResponse(err, 'Failed to create global admission request')
  }
}

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null)
  const dispatchParsed = DispatchBody.safeParse(body)
  if (dispatchParsed.success) {
    const granted = await dispatchGlobalAdmissions({
      resourceClass: dispatchParsed.data.resourceClass,
      limit: dispatchParsed.data.limit,
      leaseMs: dispatchParsed.data.leaseMs,
    })
    return NextResponse.json({ granted })
  }

  const releaseParsed = ReleaseBody.safeParse(body)
  if (!releaseParsed.success) {
    return NextResponse.json({ error: 'Invalid global admission patch body', issues: releaseParsed.error.issues }, { status: 400 })
  }

  try {
    const request = await releaseGlobalAdmissionRequest({
      id: releaseParsed.data.id,
      reason: releaseParsed.data.reason,
    })
    return NextResponse.json({ request })
  } catch (err) {
    return globalAdmissionErrorResponse(err, 'Failed to release global admission request')
  }
}

function globalAdmissionErrorResponse(err: unknown, fallback: string) {
  if (err instanceof GlobalAdmissionServiceError) {
    const status =
      err.code === 'GLOBAL_ADMISSION_PROJECT_NOT_FOUND' || err.code === 'GLOBAL_ADMISSION_NOT_FOUND'
        ? 404
        : err.code === 'GLOBAL_ADMISSION_CONFLICT'
          ? 409
          : 400
    return NextResponse.json({ error: err.message, code: err.code }, { status })
  }
  console.error('[paac/global-admission] request failed', err)
  return NextResponse.json({ error: fallback }, { status: 500 })
}
