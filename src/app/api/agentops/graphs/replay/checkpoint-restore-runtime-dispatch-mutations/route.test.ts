import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-dispatch-mutations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('executes checkpoint restore runtime dispatch mutation intent', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation.mockResolvedValue(dispatchMutation('executed'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      dispatchApprovalId: 'papr_dispatch',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:prj_1:pchk_1:prd_1:papr_resume',
      executedBy: 'operator',
      reason: 'Request controlled dispatch intent.',
    }))

    expect(response.status).toBe(201)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      dispatchApprovalId: 'papr_dispatch',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:prj_1:pchk_1:prd_1:papr_resume',
      executedBy: 'operator',
      reason: 'Request controlled dispatch intent.',
    })
    await expect(response.json()).resolves.toMatchObject({
      status: 'executed',
      auditEventId: 'pevt_dispatch',
      outboxId: 'peob_dispatch',
    })
  })

  it('returns already applied dispatch mutation intent', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation.mockResolvedValue(dispatchMutation('already_applied'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:prj_1:pchk_1:prd_1:papr_resume',
      executedBy: 'operator',
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ status: 'already_applied' })
  })

  it('maps non-executable dispatch mutation to 400', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Checkpoint restore runtime dispatch approval is REQUESTED, not APPROVED.',
        'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_NOT_EXECUTABLE',
      ),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:prj_1:pchk_1:prd_1:papr_resume',
      executedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_NOT_EXECUTABLE' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-dispatch-mutations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function dispatchMutation(status: 'executed' | 'already_applied') {
  return {
    id: 'crcrdm_pevt_dispatch',
    projectId: 'prj_1',
    status,
    dispatchApprovalId: 'papr_dispatch',
    dispatchApprovalStatus: 'APPROVED',
    dispatchApprovalVersion: 1,
    dispatchDryRunId: 'crcrdd_prd_1',
    dispatchIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:prj_1:pchk_1:prd_1:papr_resume',
    runtimeExecutionPlanId: 'crcrep_prd_1',
    checkpointRestoreDecisionId: 'prd_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_dispatch',
    outboxId: status === 'executed' ? 'peob_dispatch' : null,
    executedWrites: status === 'executed' ? 2 : 0,
    writeOrder: [
      'verify_dispatch_approval_approved',
      'recheck_dispatch_dry_run',
      'append_runtime_resume_dispatch_requested_event',
      'enqueue_runtime_resume_dispatch_evidence',
      'verify_dispatch_intent_result',
    ],
    killSwitchRequired: true,
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_dispatch', label: 'checkpoint.restore.runtime_resume.dispatch_requested' }],
    executedAt: 3,
  }
}
