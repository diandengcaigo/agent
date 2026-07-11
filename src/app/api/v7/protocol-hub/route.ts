import { desc, eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'

const ProtocolHubStatus = z.enum(['planned', 'negotiating', 'ready', 'failed'])

const ProtocolHubBody = z.object({
  protocolType: z.string().min(1).max(64),
  peerName: z.string().min(1).max(128),
  endpointUrl: z.string().url().max(512),
  requestedVersion: z.string().min(1).max(32),
  negotiatedVersion: z.string().min(1).max(32).nullable().optional(),
  status: ProtocolHubStatus.optional(),
  compatibilityNote: z.string().max(1000).nullable().optional(),
  lastCheckedAt: z.number().int().nonnegative().nullable().optional(),
})

const ProtocolHubPatchBody = z.object({
  id: z.string().min(1),
  protocolType: z.string().min(1).max(64).optional(),
  peerName: z.string().min(1).max(128).optional(),
  endpointUrl: z.string().url().max(512).optional(),
  requestedVersion: z.string().min(1).max(32).optional(),
  negotiatedVersion: z.string().min(1).max(32).nullable().optional(),
  status: ProtocolHubStatus.optional(),
  compatibilityNote: z.string().max(1000).nullable().optional(),
  lastCheckedAt: z.number().int().nonnegative().nullable().optional(),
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

export async function GET(request: NextRequest) {
  try {
    const id = getId(request)
    if (id) {
      const connection = await db.query.protocolHubConnections.findFirst({
        where: eq(schema.protocolHubConnections.id, id),
      })
      if (!connection) {
        return NextResponse.json({ error: `Protocol hub connection not found: ${id}` }, { status: 404 })
      }
      return NextResponse.json({ connection })
    }

    const connections = await db.query.protocolHubConnections.findMany({
      orderBy: [desc(schema.protocolHubConnections.updatedAt)],
      limit: 200,
    })
    return NextResponse.json({
      connections,
      summary: {
        total: connections.length,
        byStatus: summarize(connections),
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = ProtocolHubBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const [connection] = await db
      .insert(schema.protocolHubConnections)
      .values({
        id: newId('phc'),
        protocolType: parsed.data.protocolType,
        peerName: parsed.data.peerName,
        endpointUrl: parsed.data.endpointUrl,
        requestedVersion: parsed.data.requestedVersion,
        negotiatedVersion: parsed.data.negotiatedVersion ?? null,
        status: parsed.data.status ?? 'planned',
        compatibilityNote: parsed.data.compatibilityNote ?? null,
        lastCheckedAt: parsed.data.lastCheckedAt ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    return NextResponse.json({ connection }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = ProtocolHubPatchBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const current = await db.query.protocolHubConnections.findFirst({
      where: eq(schema.protocolHubConnections.id, parsed.data.id),
    })
    if (!current) {
      return NextResponse.json({ error: `Protocol hub connection not found: ${parsed.data.id}` }, { status: 404 })
    }

    const [connection] = await db
      .update(schema.protocolHubConnections)
      .set({
        protocolType: parsed.data.protocolType !== undefined ? parsed.data.protocolType : current.protocolType,
        peerName: parsed.data.peerName !== undefined ? parsed.data.peerName : current.peerName,
        endpointUrl: parsed.data.endpointUrl !== undefined ? parsed.data.endpointUrl : current.endpointUrl,
        requestedVersion:
          parsed.data.requestedVersion !== undefined ? parsed.data.requestedVersion : current.requestedVersion,
        negotiatedVersion:
          parsed.data.negotiatedVersion !== undefined ? parsed.data.negotiatedVersion : current.negotiatedVersion,
        status: parsed.data.status !== undefined ? parsed.data.status : current.status,
        compatibilityNote:
          parsed.data.compatibilityNote !== undefined ? parsed.data.compatibilityNote : current.compatibilityNote,
        lastCheckedAt: parsed.data.lastCheckedAt !== undefined ? parsed.data.lastCheckedAt : current.lastCheckedAt ?? now,
        updatedAt: now,
      })
      .where(eq(schema.protocolHubConnections.id, parsed.data.id))
      .returning()

    return NextResponse.json({ connection })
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
      .delete(schema.protocolHubConnections)
      .where(eq(schema.protocolHubConnections.id, id))
      .returning({ id: schema.protocolHubConnections.id })
    if (deleted.length === 0) {
      return NextResponse.json({ error: `Protocol hub connection not found: ${id}` }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
