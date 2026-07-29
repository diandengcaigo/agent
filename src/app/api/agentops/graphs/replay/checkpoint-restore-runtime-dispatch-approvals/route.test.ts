import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-dispatch-approvals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('requests checkpoint restore runtime dispatch approval', async () => {
    service.requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval.mockResolvedValue({
      approval: dispatchApproval(),
      created: true,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      requestedBy: 'operator',
      reason: 'Authorize final dispatch gate.',
    }))

    expect(response.status).toBe(201)
    expect(service.requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      requestedBy: 'operator',
      reason: 'Authorize final dispatch gate.',
    })
    await expect(response.json()).resolves.toMatchObject({
      approval: { approvalId: 'papr_dispatch', dispatchDryRunId: 'crcrdd_prd_1' },
      created: true,
    })
  })

  it('returns existing checkpoint restore runtime dispatch approval', async () => {
    service.requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval.mockResolvedValue({
      approval: dispatchApproval(),
      created: false,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ created: false })
  })

  it('maps blocked dispatch dry-run to 400', async () => {
    service.requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Checkpoint restore runtime resume dispatch approval requires a ready dispatch dry-run.',
        'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_DRY_RUN_BLOCKED',
      ),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_DRY_RUN_BLOCKED' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-dispatch-approvals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function dispatchApproval() {
  return {
    id: 'crcrda_papr_dispatch',
    projectId: 'prj_1',
    approvalId: 'papr_dispatch',
    approvalStatus: 'REQUESTED',
    approvalVersion: 1,
    dispatchDryRunId: 'crcrdd_prd_1',
    dispatchDryRunStatus: 'ready',
    dispatchIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint.restore.runtime_resume.planned:prj_1:pchk_1',
    runtimeExecutionPlanId: 'crcrep_1',
    checkpointRestoreDecisionId: 'prd_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    requestedBy: 'operator',
    reason: 'Authorize final dispatch gate.',
    executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_approval_only_no_runner_dispatch',
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'langgraph_adapter'],
    requestedAt: 3,
  }
}
