import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db, schema } from '@/db/client'
import type { TraceSpanRow, TraceRow } from '@/db/schema'

// ─── Route context ────────────────────────────────────────────

interface RouteContext {
  params: Promise<{ id: string }>
}

// ─── Types ────────────────────────────────────────────────────

interface SpanTreeNode {
  span: TraceSpanRow
  children: SpanTreeNode[]
}

// ─── GET /api/v10/observability/traces/[id] ───────────────────

export async function GET(request: Request, ctx: RouteContext) {
  const { id } = await ctx.params

  // Fetch trace
  const traces = await db
    .select()
    .from(schema.traces)
    .where(eq(schema.traces.id, id))
    .limit(1)

  const trace = traces[0] ?? null
  if (!trace) {
    return NextResponse.json({ error: 'Trace not found' }, { status: 404 })
  }

  // Fetch all spans for this trace
  const spans = await db
    .select()
    .from(schema.traceSpans)
    .where(eq(schema.traceSpans.traceId, id))
    .orderBy(schema.traceSpans.startedAt)

  // Build span tree
  const spanTree = buildSpanTree(spans)

  return NextResponse.json({
    trace,
    spans,
    spanTree,
  })
}

// ─── Helpers ──────────────────────────────────────────────────

function buildSpanTree(spans: TraceSpanRow[]): SpanTreeNode[] {
  const childrenMap = new Map<string | null, TraceSpanRow[]>()
  const roots: TraceSpanRow[] = []

  for (const span of spans) {
    const parentId = span.parentSpanId
    if (parentId === null) {
      roots.push(span)
    } else {
      if (!childrenMap.has(parentId)) {
        childrenMap.set(parentId, [])
      }
      childrenMap.get(parentId)!.push(span)
    }
  }

  function buildNode(span: TraceSpanRow): SpanTreeNode {
    return {
      span,
      children: (childrenMap.get(span.id) ?? []).map(buildNode),
    }
  }

  return roots.map(buildNode)
}
