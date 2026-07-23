import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  GraphRuntimeGateServiceError,
  requestCheckpointReplayResumeApproval,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

const RequestCheckpointReplayResumeApprovalBody = z.object({
  projectId: z.string().min(1),
  requestedBy: z.string().min(1).default('operator'),
  approvalId: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  const body = RequestCheckpointReplayResumeApprovalBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid checkpoint replay resume approval request', issues: body.error.issues }, { status: 400 })
  }

  try {
    const result = await requestCheckpointReplayResumeApproval(body.data)
    return NextResponse.json(result, { status: result.created ? 201 : 200 })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400 },
      )
    }
    return NextResponse.json({ error: 'Failed to request checkpoint replay resume approval' }, { status: 500 })
  }
}
