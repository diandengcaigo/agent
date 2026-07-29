import { NextResponse } from 'next/server'

import {
  GraphRuntimeGateServiceError,
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval,
} from '@/server/graph-runtime-gate-service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : ''
  if (!projectId) {
    return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' } }, { status: 400 })
  }

  const recoveryApprovalId = typeof body?.recoveryApprovalId === 'string' && body.recoveryApprovalId.trim()
    ? body.recoveryApprovalId.trim()
    : typeof body?.approvalId === 'string' && body.approvalId.trim()
      ? body.approvalId.trim()
      : null
  const requestedBy = typeof body?.requestedBy === 'string' && body.requestedBy.trim() ? body.requestedBy.trim() : 'operator'
  const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null

  try {
    const result = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval({
      projectId,
      recoveryApprovalId,
      requestedBy,
      reason,
    })
    return NextResponse.json(result, { status: result.created ? 201 : 200 })
  } catch (error) {
    if (error instanceof GraphRuntimeGateServiceError) {
      const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
    }
    throw error
  }
}
