import { desc, eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'

const FederatedMeshStatus = z.enum(['planned', 'active', 'paused', 'failed'])

const FederatedMeshBody = z.object({
  sourceDomainId: z.string().min(1),
  targetDomainId: z.string().min(1),
  protocolHubConnectionId: z.string().min(1).nullable().optional(),
  delegationChain: z.array(z.string().min(1)).default([]),
  routingMode: z.string().min(1).max(64).default('primary'),
  failoverStrategy: z.string().min(1).max(128).default('retry'),
  status: FederatedMeshStatus.optional(),
  lastDecision: z.string().max(2000).nullable().optional(),
  lastError: z.string().max(2000).nullable().optional(),
  replayCursor: z.string().max(512).nullable().optional(),
})

const FederatedMeshPatchBody = z.object({
  id: z.string().min(1),
  sourceDomainId: z.string().min(1).optional(),
  targetDomainId: z.string().min(1).optional(),
  protocolHubConnectionId: z.string().min(1).nullable().optional(),
  delegationChain: z.array(z.string().min(1)).optional(),
  routingMode: z.string().min(1).max(64).optional(),
  failoverStrategy: z.string().min(1).max(128).optional(),
  status: FederatedMeshStatus.optional(),
  lastDecision: z.string().max(2000).nullable().optional(),
  lastError: z.string().max(2000).nullable().optional(),
  replayCursor: z.string().max(512).nullable().optional(),
})

function getId(request: NextRequest): string | null {
  return new URL(request.url).searchParams.get('id')?.trim() ?? null
}

function summarize(rows: Array<{ status: string }>) {
  return rows.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] ?? 0) + 1
    return acc
  }, {})
}

function parseDelegationChain(value: string | null): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as unknown
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export async function GET(request: NextRequest) {
  try {
    const id = getId(request)
    if (id) {
      const route = await db.query.federatedMeshRoutes.findFirst({
        where: eq(schema.federatedMeshRoutes.id, id),
      })
      if (!route) {
        return NextResponse.json({ error: `Federated mesh route not found: ${id}` }, { status: 404 })
      }
      return NextResponse.json({
        route: {
          ...route,
          delegationChain: parseDelegationChain(route.delegationChain),
        },
      })
    }

    const routes = await db.query.federatedMeshRoutes.findMany({
      orderBy: [desc(schema.federatedMeshRoutes.updatedAt)],
      limit: 200,
    })
    return NextResponse.json({
      routes: routes.map((route) => ({
        ...route,
        delegationChain: parseDelegationChain(route.delegationChain),
      })),
      summary: {
        total: routes.length,
        byStatus: summarize(routes),
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = FederatedMeshBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const [route] = await db
      .insert(schema.federatedMeshRoutes)
      .values({
        id: newId('fmr'),
        sourceDomainId: parsed.data.sourceDomainId,
        targetDomainId: parsed.data.targetDomainId,
        protocolHubConnectionId: parsed.data.protocolHubConnectionId ?? null,
        delegationChain: JSON.stringify(parsed.data.delegationChain ?? []),
        routingMode: parsed.data.routingMode ?? 'primary',
        failoverStrategy: parsed.data.failoverStrategy ?? 'retry',
        status: parsed.data.status ?? 'planned',
        lastDecision: parsed.data.lastDecision ?? null,
        lastError: parsed.data.lastError ?? null,
        replayCursor: parsed.data.replayCursor ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    return NextResponse.json(
      {
        route: {
          ...route,
          delegationChain: parseDelegationChain(route.delegationChain),
        },
      },
      { status: 201 },
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = FederatedMeshPatchBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const current = await db.query.federatedMeshRoutes.findFirst({
      where: eq(schema.federatedMeshRoutes.id, parsed.data.id),
    })
    if (!current) {
      return NextResponse.json({ error: `Federated mesh route not found: ${parsed.data.id}` }, { status: 404 })
    }

    const [route] = await db
      .update(schema.federatedMeshRoutes)
      .set({
        sourceDomainId:
          parsed.data.sourceDomainId !== undefined ? parsed.data.sourceDomainId : current.sourceDomainId,
        targetDomainId:
          parsed.data.targetDomainId !== undefined ? parsed.data.targetDomainId : current.targetDomainId,
        protocolHubConnectionId:
          parsed.data.protocolHubConnectionId !== undefined
            ? parsed.data.protocolHubConnectionId
            : current.protocolHubConnectionId,
        delegationChain:
          parsed.data.delegationChain !== undefined ? JSON.stringify(parsed.data.delegationChain) : current.delegationChain,
        routingMode: parsed.data.routingMode !== undefined ? parsed.data.routingMode : current.routingMode,
        failoverStrategy:
          parsed.data.failoverStrategy !== undefined ? parsed.data.failoverStrategy : current.failoverStrategy,
        status: parsed.data.status !== undefined ? parsed.data.status : current.status,
        lastDecision: parsed.data.lastDecision !== undefined ? parsed.data.lastDecision : current.lastDecision,
        lastError: parsed.data.lastError !== undefined ? parsed.data.lastError : current.lastError,
        replayCursor: parsed.data.replayCursor !== undefined ? parsed.data.replayCursor : current.replayCursor,
        updatedAt: now,
      })
      .where(eq(schema.federatedMeshRoutes.id, parsed.data.id))
      .returning()

    return NextResponse.json({
      route: {
        ...route,
        delegationChain: parseDelegationChain(route.delegationChain),
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const id = getId(request)
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }

  try {
    const deleted = await db
      .delete(schema.federatedMeshRoutes)
      .where(eq(schema.federatedMeshRoutes.id, id))
      .returning({ id: schema.federatedMeshRoutes.id })
    if (deleted.length === 0) {
      return NextResponse.json({ error: `Federated mesh route not found: ${id}` }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
