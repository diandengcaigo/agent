import { desc, eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'

const SettlementStatus = z.enum(['draft', 'issued', 'pending', 'settled', 'disputed'])

const SettlementBody = z.object({
  meshRouteId: z.string().min(1).nullable().optional(),
  partnerName: z.string().min(1).max(128),
  usageWindowStartAt: z.number().int().nonnegative(),
  usageWindowEndAt: z.number().int().nonnegative(),
  usageUnits: z.number().nonnegative(),
  currency: z.string().min(3).max(8).default('USD'),
  amountMicros: z.number().int().nonnegative(),
  invoiceNumber: z.string().max(64).nullable().optional(),
  evidenceRef: z.string().max(512).nullable().optional(),
  status: SettlementStatus.optional(),
  disputedAt: z.number().int().nonnegative().nullable().optional(),
  settledAt: z.number().int().nonnegative().nullable().optional(),
})

const SettlementPatchBody = z.object({
  id: z.string().min(1),
  meshRouteId: z.string().min(1).nullable().optional(),
  partnerName: z.string().min(1).max(128).optional(),
  usageWindowStartAt: z.number().int().nonnegative().optional(),
  usageWindowEndAt: z.number().int().nonnegative().optional(),
  usageUnits: z.number().nonnegative().optional(),
  currency: z.string().min(3).max(8).optional(),
  amountMicros: z.number().int().nonnegative().optional(),
  invoiceNumber: z.string().max(64).nullable().optional(),
  evidenceRef: z.string().max(512).nullable().optional(),
  status: SettlementStatus.optional(),
  disputedAt: z.number().int().nonnegative().nullable().optional(),
  settledAt: z.number().int().nonnegative().nullable().optional(),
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
      const settlement = await db.query.settlementRecords.findFirst({
        where: eq(schema.settlementRecords.id, id),
      })
      if (!settlement) {
        return NextResponse.json({ error: `Settlement record not found: ${id}` }, { status: 404 })
      }
      return NextResponse.json({ settlement })
    }

    const settlements = await db.query.settlementRecords.findMany({
      orderBy: [desc(schema.settlementRecords.updatedAt)],
      limit: 200,
    })
    return NextResponse.json({
      settlements,
      summary: {
        total: settlements.length,
        byStatus: summarize(settlements),
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = SettlementBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const [settlement] = await db
      .insert(schema.settlementRecords)
      .values({
        id: newId('smt'),
        meshRouteId: parsed.data.meshRouteId ?? null,
        partnerName: parsed.data.partnerName,
        usageWindowStartAt: parsed.data.usageWindowStartAt,
        usageWindowEndAt: parsed.data.usageWindowEndAt,
        usageUnits: parsed.data.usageUnits,
        currency: parsed.data.currency ?? 'USD',
        amountMicros: parsed.data.amountMicros,
        invoiceNumber: parsed.data.invoiceNumber ?? null,
        evidenceRef: parsed.data.evidenceRef ?? null,
        status: parsed.data.status ?? 'draft',
        disputedAt: parsed.data.disputedAt ?? null,
        settledAt: parsed.data.settledAt ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
    return NextResponse.json({ settlement }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = SettlementPatchBody.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const now = Date.now()
    const current = await db.query.settlementRecords.findFirst({
      where: eq(schema.settlementRecords.id, parsed.data.id),
    })
    if (!current) {
      return NextResponse.json({ error: `Settlement record not found: ${parsed.data.id}` }, { status: 404 })
    }

    const [settlement] = await db
      .update(schema.settlementRecords)
      .set({
        meshRouteId: parsed.data.meshRouteId !== undefined ? parsed.data.meshRouteId : current.meshRouteId,
        partnerName: parsed.data.partnerName !== undefined ? parsed.data.partnerName : current.partnerName,
        usageWindowStartAt:
          parsed.data.usageWindowStartAt !== undefined ? parsed.data.usageWindowStartAt : current.usageWindowStartAt,
        usageWindowEndAt:
          parsed.data.usageWindowEndAt !== undefined ? parsed.data.usageWindowEndAt : current.usageWindowEndAt,
        usageUnits: parsed.data.usageUnits !== undefined ? parsed.data.usageUnits : current.usageUnits,
        currency: parsed.data.currency !== undefined ? parsed.data.currency : current.currency,
        amountMicros: parsed.data.amountMicros !== undefined ? parsed.data.amountMicros : current.amountMicros,
        invoiceNumber: parsed.data.invoiceNumber !== undefined ? parsed.data.invoiceNumber : current.invoiceNumber,
        evidenceRef: parsed.data.evidenceRef !== undefined ? parsed.data.evidenceRef : current.evidenceRef,
        status: parsed.data.status !== undefined ? parsed.data.status : current.status,
        disputedAt: parsed.data.disputedAt !== undefined ? parsed.data.disputedAt : current.disputedAt,
        settledAt: parsed.data.settledAt !== undefined ? parsed.data.settledAt : current.settledAt,
        updatedAt: now,
      })
      .where(eq(schema.settlementRecords.id, parsed.data.id))
      .returning()

    return NextResponse.json({ settlement })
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
      .delete(schema.settlementRecords)
      .where(eq(schema.settlementRecords.id, id))
      .returning({ id: schema.settlementRecords.id })
    if (deleted.length === 0) {
      return NextResponse.json({ error: `Settlement record not found: ${id}` }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
