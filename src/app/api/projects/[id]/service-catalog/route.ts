import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { getProject } from '@/server/project-service'
import {
  createServiceCatalogBinding,
  createServiceCatalogEntry,
  getServiceCatalogSummary,
} from '@/server/service-catalog-service'
import { AppError } from '@/server/app-error'

interface RouteContext {
  params: Promise<{ id: string }>
}

const ServiceEntrySchema = z.object({
  kind: z.literal('service'),
  serviceName: z.string().trim().min(1).max(128),
  owningTeam: z.string().trim().min(1).max(128),
  contractVersion: z.string().trim().min(1).max(64),
  compatibilityWindow: z.string().trim().min(1).max(128),
  sloMs: z.number().int().positive().max(24 * 60 * 60 * 1000),
  availabilityTargetBps: z.number().int().positive().max(10_000),
  contractSummary: z.string().trim().min(1).max(500),
  consumerTeams: z.array(z.string().trim().min(1).max(128)).default([]),
  status: z.enum(['active', 'deprecated', 'blocked']).optional(),
})

const ServiceBindingSchema = z.object({
  kind: z.literal('binding'),
  providerServiceId: z.string().trim().min(1),
  consumerProjectId: z.string().trim().min(1),
  consumerTeam: z.string().trim().min(1).max(128),
  requiredVersion: z.string().trim().min(1).max(64),
  requiredCompatibilityWindow: z.string().trim().min(1).max(128),
  bindingStatus: z.enum(['requested', 'approved', 'blocked', 'retired']).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
})

const BodySchema = z.discriminatedUnion('kind', [ServiceEntrySchema, ServiceBindingSchema])

export async function GET(_req: NextRequest, ctx: RouteContext) {
  const { id: projectId } = await ctx.params
  const project = await getProject(projectId)
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const summary = await getServiceCatalogSummary(projectId)
  return NextResponse.json({ ok: true, summary }, { status: 200 })
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id: projectId } = await ctx.params
  const project = await getProject(projectId)
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const parsed = BodySchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid service catalog payload', details: parsed.error.flatten() }, { status: 400 })
  }

  try {
    if (parsed.data.kind === 'service') {
      const entry = await createServiceCatalogEntry(projectId, parsed.data)
      return NextResponse.json({ ok: true, entry }, { status: 201 })
    }

    const binding = await createServiceCatalogBinding(projectId, parsed.data)
    return NextResponse.json({ ok: true, binding }, { status: 201 })
  } catch (error) {
    return toErrorResponse(error)
  }
}

async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    return null
  }
}

function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: 'Service catalog request failed' }, { status: 500 })
}
