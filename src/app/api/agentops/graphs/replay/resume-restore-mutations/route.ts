import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  executeCheckpointResumeRestoreMutation,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

const ExecuteCheckpointResumeRestoreMutationBody = z.object({
  projectId: z.string().min(1),
  approvalId: z.string().min(1).optional().nullable(),
  expectedIdempotencyKey: z.string().min(1),
  executedBy: z.string().min(1),
  reason: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  const body = ExecuteCheckpointResumeRestoreMutationBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json(
      { error: 'Invalid checkpoint resume restore mutation request', issues: body.error.issues },
      { status: 400 },
    )
  }

  try {
    const result = await executeCheckpointResumeRestoreMutation(body.data)
    return NextResponse.json({ result })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: statusForCode(err.code) },
      )
    }
    return NextResponse.json({ error: 'Failed to execute checkpoint resume restore mutation' }, { status: 500 })
  }
}

function statusForCode(code: GraphRuntimeGateServiceError['code']): number {
  if (code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND') return 404
  if (
    code === 'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE'
    || code === 'GRAPH_RUNTIME_RESTORE_MUTATION_IDEMPOTENCY_CONFLICT'
  ) {
    return 409
  }
  return 400
}
