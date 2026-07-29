import { NextResponse } from 'next/server'

import {
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const projectId = url.searchParams.get('projectId')?.trim()
  const recoveryApprovalId =
    url.searchParams.get('recoveryApprovalId')?.trim() || url.searchParams.get('approvalId')?.trim() || null
  if (!projectId) {
    return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' } }, { status: 400 })
  }

  try {
    const verification =
      await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification({
        projectId,
        recoveryApprovalId,
      })
    return NextResponse.json({ verification })
  } catch (error) {
    if (error instanceof GraphRuntimeGateServiceError) {
      const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
    }
    throw error
  }
}
