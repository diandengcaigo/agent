import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

const RequestCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationBody = z.object({
  projectId: z.string().min(1),
  recoveryApprovalId: z.string().optional().nullable(),
  expectedIdempotencyKey: z.string().min(1),
  executedBy: z.string().min(1).default('operator'),
  confirmRetryIntent: z.literal(true),
  reason: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  const parsed = RequestCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid checkpoint restore runtime runner lifecycle recovery retry mutation request', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation(parsed.data)
    return NextResponse.json({ result }, { status: result.status === 'already_applied' ? 200 : 201 })
  } catch (error) {
    if (error instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400 },
      )
    }
    return NextResponse.json({ error: 'Failed to execute checkpoint restore runtime runner lifecycle recovery retry mutation' }, { status: 500 })
  }
}
