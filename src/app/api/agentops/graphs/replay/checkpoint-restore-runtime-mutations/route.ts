import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const dynamic = 'force-dynamic'

const ExecuteCheckpointRestoreRuntimeMutationBodySchema = z.object({
  projectId: z.string().min(1),
  approvalId: z.string().min(1).optional().nullable(),
  expectedIdempotencyKey: z.string().min(1),
  executedBy: z.string().min(1),
  reason: z.string().min(1).optional().nullable(),
})

export async function POST(request: Request) {
  const parsed = ExecuteCheckpointRestoreRuntimeMutationBodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'Invalid checkpoint restore runtime resume mutation request' } },
      { status: 400 },
    )
  }

  try {
    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation(parsed.data)
    return NextResponse.json({ result })
  } catch (error) {
    if (error instanceof GraphRuntimeGateServiceError) {
      const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND'
        ? 404
        : error.code === 'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_IDEMPOTENCY_CONFLICT'
          ? 409
          : 400
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
    }
    throw error
  }
}
