import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  getProjectMemoryGovernanceSnapshot,
  listProjectMemoryGovernance,
  MemoryGovernanceServiceError,
  summarizeProjectMemoryGovernance,
  upsertProjectMemoryGovernance,
} from '@/server/memory-governance-service'

const UpsertMemoryGovernanceBody = z.object({
  memoryId: z.string().min(1),
  status: z.enum(['ACTIVE', 'REVOKED', 'EXPIRED']),
  reason: z.string().nullable().optional(),
  revokedBy: z.string().nullable().optional(),
  expiresAt: z.number().int().nullable().optional(),
  expectedVersion: z.number().int().positive().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const [items, summary, snapshot] = await Promise.all([
    listProjectMemoryGovernance(id),
    summarizeProjectMemoryGovernance(id),
    getProjectMemoryGovernanceSnapshot(id),
  ])
  return NextResponse.json({ items, summary, snapshot })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = UpsertMemoryGovernanceBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid memory governance body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const item = await upsertProjectMemoryGovernance(id, parsed.data)
    return NextResponse.json({ item }, { status: 201 })
  } catch (err) {
    if (err instanceof MemoryGovernanceServiceError) {
      const status =
        err.code === 'MEMORY_GOVERNANCE_PROJECT_NOT_FOUND' || err.code === 'MEMORY_GOVERNANCE_MEMORY_NOT_FOUND'
          ? 404
          : err.code === 'MEMORY_GOVERNANCE_VERSION_CONFLICT'
            ? 409
            : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    console.error('[projects/memory-governance] failed to upsert memory governance', err)
    return NextResponse.json({ error: 'Failed to upsert memory governance' }, { status: 500 })
  }
}
