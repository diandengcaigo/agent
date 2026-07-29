import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  executeCheckpointResumeCheckpointRestore,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const dynamic = 'force-dynamic'

const ExecuteCheckpointRestoreBodySchema = z.object({
  projectId: z.string().min(1),
  approvalId: z.string().min(1).optional().nullable(),
  expectedIdempotencyKey: z.string().min(1),
  executedBy: z.string().min(1),
  reason: z.string().min(1).optional().nullable(),
})

export async function POST(request: Request) {
  const parsed = ExecuteCheckpointRestoreBodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'Invalid checkpoint restore request' } },
      { status: 400 },
    )
  }

  try {
    const result = await executeCheckpointResumeCheckpointRestore(parsed.data)
    return NextResponse.json({ result })
  } catch (error) {
    if (error instanceof GraphRuntimeGateServiceError) {
      const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND'
        ? 404
        : error.code === 'GRAPH_RUNTIME_CHECKPOINT_RESTORE_IDEMPOTENCY_CONFLICT'
          ? 409
          : 400
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
    }
    throw error
  }
}
