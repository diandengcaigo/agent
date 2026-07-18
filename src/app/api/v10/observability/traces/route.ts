import { desc, eq, and, count, gte, lte } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'

// ─── Query schema ─────────────────────────────────────────────

const ListTracesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  agentId: z.string().trim().max(128).optional(),
  status: z.enum(['running', 'completed', 'failed']).optional(),
  startTime: z.coerce.number().int().optional(),
  endTime: z.coerce.number().int().optional(),
  q: z.string().trim().max(256).optional(),
})

// ─── GET /api/v10/observability/traces ────────────────────────

export async function GET(request: Request) {
  const url = new URL(request.url)
  const parsed = ListTracesQuerySchema.safeParse(
    Object.fromEntries(url.searchParams.entries()),
  )
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid query parameters', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  const { page, pageSize, agentId, status, startTime, endTime, q } = parsed.data

  // Build filters
  const filters: ReturnType<typeof eq>[] = []

  if (agentId) {
    filters.push(eq(schema.traces.agentId, agentId))
  }
  if (status) {
    filters.push(eq(schema.traces.status, status))
  }
  if (startTime !== undefined) {
    filters.push(gte(schema.traces.startedAt, startTime))
  }
  if (endTime !== undefined) {
    filters.push(lte(schema.traces.startedAt, endTime))
  }

  const where = filters.length > 0 ? and(...filters) : undefined

  // Count total
  const [totalResult] = await db
    .select({ value: count() })
    .from(schema.traces)
    .where(where)

  const total = totalResult?.value ?? 0

  // Fetch page
  const offset = (page - 1) * pageSize
  const traces = await db
    .select()
    .from(schema.traces)
    .where(where)
    .orderBy(desc(schema.traces.startedAt))
    .limit(pageSize)
    .offset(offset)

  return NextResponse.json({
    traces,
    total,
    page,
    pageSize,
  })
}
