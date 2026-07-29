import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

const ExecuteCheckpointRestoreRuntimeRunnerDispatchExecutionBody = z.object({
  projectId: z.string().min(1),
  approvalId: z.string().optional().nullable(),
  expectedIdempotencyKey: z.string().min(1),
  executedBy: z.string().min(1).default('operator'),
  confirmRunnerExecution: z.literal(true),
  reason: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  const body = ExecuteCheckpointRestoreRuntimeRunnerDispatchExecutionBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid checkpoint restore runtime runner dispatch execution request', issues: body.error.issues }, { status: 400 })
  }

  try {
    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter(body.data)
    return NextResponse.json(result, { status: result.status === 'executed' ? 201 : 200 })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400 },
      )
    }
    return NextResponse.json({ error: 'Failed to execute checkpoint restore runtime runner dispatch execution' }, { status: 500 })
  }
}
