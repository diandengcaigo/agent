import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  completeDurableWorkflowByRunId,
  getDurableWorkflowSnapshot,
  listDurableWorkflows,
  recoverStaleDurableWorkflows,
} from '@/server/durable-workflow-service'

const RecoverBody = z.object({
  staleAfterMs: z.number().int().positive().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const [workflows, snapshot] = await Promise.all([
    listDurableWorkflows(id),
    getDurableWorkflowSnapshot(id),
  ])
  return NextResponse.json({ workflows, snapshot })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = RecoverBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid workflow recovery body', issues: parsed.error.issues }, { status: 400 })
  }
  const summary = await recoverStaleDurableWorkflows(id, parsed.data.staleAfterMs ?? 5 * 60_000)
  return NextResponse.json({ summary })
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || typeof (body as { runId?: unknown }).runId !== 'string') {
    return NextResponse.json({ error: 'Invalid workflow completion body' }, { status: 400 })
  }
  const result = await completeDurableWorkflowByRunId((body as { runId: string }).runId, 'complete')
  if (!result) {
    return NextResponse.json({ error: 'Workflow not found' }, { status: 404 })
  }
  return NextResponse.json({ workflow: result, conversationId: id })
}
