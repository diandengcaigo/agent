import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-post-dispatch-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume post-dispatch verification', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification.mockResolvedValue(verificationResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-post-dispatch-verifications?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-post-dispatch-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification).not.toHaveBeenCalled()
  })
})

function verificationResult() {
  return {
    id: 'crcrpdv_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    dispatchApprovalId: 'papr_dispatch_1',
    dispatchDryRunId: 'crcrdd_prdv_restore_applied',
    dispatchIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1',
    runtimeExecutionPlanId: 'crcrep_prdv_restore_applied',
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_dispatch_requested',
    outboxId: 'pobx_dispatch_requested',
    graphProjectionStatus: 'executed',
    checks: [
      { id: 'dispatch-requested-audit-event-present', status: 'pass', detail: 'Audit exists.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'dispatch-requested-audit-event-type-valid', status: 'pass', detail: 'Type valid.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'dispatch-requested-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pobx_dispatch_requested' },
      { id: 'dispatch-requested-payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'graph-projection-executed', status: 'pass', detail: 'Projection executed.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'runner-dispatch-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'runner-queue-still-forbidden', status: 'pass', detail: 'Runner queue forbidden.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'task-worker-lease-still-forbidden', status: 'pass', detail: 'Task and worker lease forbidden.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_dispatch_requested' },
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_post_dispatch_verify_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_dispatch_requested', label: 'checkpoint.restore.runtime_resume.dispatch_requested' }],
    generatedAt: 1,
  }
}
