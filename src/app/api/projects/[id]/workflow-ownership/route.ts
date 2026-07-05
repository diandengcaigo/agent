import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  claimWorkflowOwnership,
  getWorkflowOwnershipGraph,
  releaseWorkflowOwnership,
  WorkflowOwnershipServiceError,
} from '@/server/workflow-ownership-service'

const ClaimWorkflowOwnershipBody = z.object({
  action: z.enum(['claim', 'renew']).default('claim'),
  scopeType: z.enum(['project', 'conversation', 'workflow']),
  scopeKey: z.string().min(1),
  ownerId: z.string().min(1),
  ownerKind: z.enum(['workflow', 'run', 'agent', 'system']),
  leaseMs: z.number().int().positive().optional(),
  reason: z.string().nullable().optional(),
  forceTakeover: z.boolean().optional(),
  expectedEpoch: z.number().int().positive().optional(),
  expectedFencingToken: z.number().int().positive().optional(),
})

const ReleaseWorkflowOwnershipBody = z.object({
  scopeType: z.enum(['project', 'conversation', 'workflow']),
  scopeKey: z.string().min(1),
  ownerId: z.string().min(1),
  ownerKind: z.enum(['workflow', 'run', 'agent', 'system']),
  reason: z.string().nullable().optional(),
  expectedEpoch: z.number().int().positive().optional(),
  expectedFencingToken: z.number().int().positive().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const snapshot = await getWorkflowOwnershipGraph(id)
  return NextResponse.json({ ...snapshot, snapshot })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = ClaimWorkflowOwnershipBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid workflow ownership body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const ownership = await claimWorkflowOwnership(id, parsed.data)
    const graph = await getWorkflowOwnershipGraph(id)
    return NextResponse.json({ ownership, graph, snapshot: graph }, { status: 201 })
  } catch (err) {
    return workflowOwnershipErrorResponse(err, 'Failed to claim workflow ownership')
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = ReleaseWorkflowOwnershipBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid workflow ownership release body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const ownership = await releaseWorkflowOwnership(id, parsed.data)
    const graph = await getWorkflowOwnershipGraph(id)
    return NextResponse.json({ ownership, graph, snapshot: graph })
  } catch (err) {
    return workflowOwnershipErrorResponse(err, 'Failed to release workflow ownership')
  }
}

function workflowOwnershipErrorResponse(err: unknown, fallback: string) {
  if (err instanceof WorkflowOwnershipServiceError) {
    const status =
      err.code === 'WORKFLOW_OWNERSHIP_PROJECT_NOT_FOUND' || err.code === 'WORKFLOW_OWNERSHIP_NOT_FOUND'
        ? 404
        : err.code === 'WORKFLOW_OWNERSHIP_CONFLICT'
          ? 409
          : 400
    return NextResponse.json({ error: err.message, code: err.code }, { status })
  }
  console.error('[projects/workflow-ownership] request failed', err)
  return NextResponse.json({ error: fallback }, { status: 500 })
}
