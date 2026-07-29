import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

const ExecuteCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionBody = z.object({
  projectId: z.string().min(1),
  recoveryApprovalId: z.string().optional().nullable(),
  approvalId: z.string().optional().nullable(),
  expectedIdempotencyKey: z.string().min(1),
  executedBy: z.string().min(1).default('operator'),
  confirmRetryExecution: z.literal(true),
  reason: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  const body = ExecuteCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid checkpoint restore runtime runner lifecycle recovery retry execution request', issues: body.error.issues }, { status: 400 })
  }

  try {
    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter({
      projectId: body.data.projectId,
      recoveryApprovalId: body.data.recoveryApprovalId ?? body.data.approvalId ?? null,
      expectedIdempotencyKey: body.data.expectedIdempotencyKey,
      executedBy: body.data.executedBy,
      confirmRetryExecution: body.data.confirmRetryExecution,
      reason: body.data.reason,
    })
    return NextResponse.json(result, { status: result.status === 'executed' ? 201 : 200 })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400 },
      )
    }
    return NextResponse.json({ error: 'Failed to execute checkpoint restore runtime runner lifecycle recovery retry execution' }, { status: 500 })
  }
}
