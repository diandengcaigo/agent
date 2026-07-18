import { eq, count, avg, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db, schema } from '@/db/client'

// ─── GET /api/v10/observability/summary ───────────────────────

export async function GET() {
  // Total trace count
  const [totalResult] = await db
    .select({ value: count() })
    .from(schema.traces)
  const totalTraces = totalResult?.value ?? 0

  // Completed trace count
  const [completedResult] = await db
    .select({ value: count() })
    .from(schema.traces)
    .where(eq(schema.traces.status, 'completed'))
  const completedTraces = completedResult?.value ?? 0

  // Failed trace count
  const [failedResult] = await db
    .select({ value: count() })
    .from(schema.traces)
    .where(eq(schema.traces.status, 'failed'))
  const failedTraces = failedResult?.value ?? 0

  // Running trace count
  const [runningResult] = await db
    .select({ value: count() })
    .from(schema.traces)
    .where(eq(schema.traces.status, 'running'))
  const runningTraces = runningResult?.value ?? 0

  // Average duration (only completed/failed traces)
  const [avgDurationResult] = await db
    .select({ value: avg(schema.traces.totalDurationMs) })
    .from(schema.traces)
    .where(sql`${schema.traces.totalDurationMs} IS NOT NULL`)
  const avgDurationMs = avgDurationResult?.value
    ? Math.round(Number(avgDurationResult.value))
    : null

  // Failure rate
  const failureRate =
    totalTraces > 0
      ? Math.round((failedTraces / totalTraces) * 10000) / 100
      : 0

  // Slowest agent (avg duration by agentId)
  const slowestAgentResult = await db
    .select({
      agentId: schema.traces.agentId,
      avgDurationMs: avg(schema.traces.totalDurationMs),
      traceCount: count(),
    })
    .from(schema.traces)
    .where(sql`${schema.traces.totalDurationMs} IS NOT NULL`)
    .groupBy(schema.traces.agentId)
    .orderBy(sql`avg_duration_ms DESC`)
    .limit(1)

  const slowestAgent = slowestAgentResult[0] ?? null

  return NextResponse.json({
    totalTraces,
    completedTraces,
    failedTraces,
    runningTraces,
    failureRate,
    avgDurationMs,
    slowestAgent: slowestAgent
      ? {
          agentId: slowestAgent.agentId,
          avgDurationMs: Math.round(Number(slowestAgent.avgDurationMs)),
          traceCount: slowestAgent.traceCount,
        }
      : null,
  })
}
