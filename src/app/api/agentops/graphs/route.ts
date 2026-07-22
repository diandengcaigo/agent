import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  getGraphRuntimeGateSnapshot,
  GraphRuntimeGateServiceError,
  saveGraphDraft,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

export async function GET() {
  const graphRuntimeGate = await getGraphRuntimeGateSnapshot()
  return NextResponse.json({ graphRuntimeGate })
}

const SaveGraphDraftBody = z.object({
  projectId: z.string().min(1),
  savedBy: z.string().min(1).default('operator'),
  reason: z.string().optional().nullable(),
  idempotencyKey: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  const body = SaveGraphDraftBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid graph draft save request', issues: body.error.issues }, { status: 400 })
  }

  try {
    const draft = await saveGraphDraft(body.data)
    return NextResponse.json({ draft }, { status: 201 })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' || err.code === 'GRAPH_RUNTIME_DRAFT_NOT_FOUND' ? 404 : 400 },
      )
    }
    return NextResponse.json({ error: 'Failed to save graph draft' }, { status: 500 })
  }
}
