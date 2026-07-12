import { desc, eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'

const TrustDomainStatus = z.enum(['active', 'rotating', 'revoked'])

const TrustDomainBody = z.object({
  name: z.string().min(1).max(128),
  issuer: z.string().min(1).max(128),
  audience: z.string().min(1).max(128),
  identitySubject: z.string().min(1).max(256),
  trustPolicy: z.string().min(1).max(2000),
  status: TrustDomainStatus.optional(),
  rotatedAt: z.number().int().nonnegative().nullable().optional(),
  revokedAt: z.number().int().nonnegative().nullable().optional(),
})

const TrustDomainPatchBody = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(128).optional(),
  issuer: z.string().min(1).max(128).optional(),
  audience: z.string().min(1).max(128).optional(),
  identitySubject: z.string().min(1).max(256).optional(),
  trustPolicy: z.string().min(1).max(2000).optional(),
  status: TrustDomainStatus.optional(),
  rotatedAt: z.number().int().nonnegative().nullable().optional(),
  revokedAt: z.number().int().nonnegative().nullable().optional(),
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
      const domain = await db.query.trustDomains.findFirst({
        where: eq(schema.trustDomains.id, id),
      })
      if (!domain) {
        return NextResponse.json({ error: `Trust domain not found: ${id}` }, { status: 404 })
      }
      return NextResponse.json({ domain })
    }

    const domains = await db.query.trustDomains.findMany({
      orderBy: [desc(schema.trustDomains.updatedAt)],
      limit: 200,
    })
    return NextResponse.json({
      domains,
      summary: {
        total: domains.length,
        byStatus: summarize(domains),
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = TrustDomainBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const [domain] = await db
      .insert(schema.trustDomains)
      .values({
        id: newId('tdm'),
        name: parsed.data.name,
        issuer: parsed.data.issuer,
        audience: parsed.data.audience,
        identitySubject: parsed.data.identitySubject,
        trustPolicy: parsed.data.trustPolicy,
        status: parsed.data.status ?? 'active',
        rotatedAt: parsed.data.rotatedAt ?? null,
        revokedAt: parsed.data.revokedAt ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    return NextResponse.json({ domain }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = TrustDomainPatchBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const current = await db.query.trustDomains.findFirst({
      where: eq(schema.trustDomains.id, parsed.data.id),
    })
    if (!current) {
      return NextResponse.json({ error: `Trust domain not found: ${parsed.data.id}` }, { status: 404 })
    }

    const [domain] = await db
      .update(schema.trustDomains)
      .set({
        name: parsed.data.name !== undefined ? parsed.data.name : current.name,
        issuer: parsed.data.issuer !== undefined ? parsed.data.issuer : current.issuer,
        audience: parsed.data.audience !== undefined ? parsed.data.audience : current.audience,
        identitySubject:
          parsed.data.identitySubject !== undefined ? parsed.data.identitySubject : current.identitySubject,
        trustPolicy: parsed.data.trustPolicy !== undefined ? parsed.data.trustPolicy : current.trustPolicy,
        status: parsed.data.status !== undefined ? parsed.data.status : current.status,
        rotatedAt: parsed.data.rotatedAt !== undefined ? parsed.data.rotatedAt : current.rotatedAt,
        revokedAt: parsed.data.revokedAt !== undefined ? parsed.data.revokedAt : current.revokedAt,
        updatedAt: now,
      })
      .where(eq(schema.trustDomains.id, parsed.data.id))
      .returning()

    return NextResponse.json({ domain })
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
      .delete(schema.trustDomains)
      .where(eq(schema.trustDomains.id, id))
      .returning({ id: schema.trustDomains.id })
    if (deleted.length === 0) {
      return NextResponse.json({ error: `Trust domain not found: ${id}` }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
