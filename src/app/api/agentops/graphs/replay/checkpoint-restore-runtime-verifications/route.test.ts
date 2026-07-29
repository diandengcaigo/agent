import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume post-mutation verification', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification.mockResolvedValue(verificationResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-verifications?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification).not.toHaveBeenCalled()
  })
})

function verificationResult() {
  return {
    id: 'crcrpv_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    runtimeDryRunId: 'crcrd_prdv_restore_applied',
    runtimeExecutionPlanId: 'crcrep_prdv_restore_applied',
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    idempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1',
    auditEventId: 'pevt_runtime_planned',
    outboxId: 'pobx_runtime_planned',
    graphProjectionStatus: 'executed',
    checks: [
      { id: 'runtime-planned-audit-event-present', status: 'pass', detail: 'Audit exists.', evidenceId: 'pevt_runtime_planned' },
      { id: 'runtime-planned-audit-event-type-valid', status: 'pass', detail: 'Type valid.', evidenceId: 'pevt_runtime_planned' },
      { id: 'runtime-planned-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pobx_runtime_planned' },
      { id: 'runtime-planned-payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'pevt_runtime_planned' },
      { id: 'graph-projection-executed', status: 'pass', detail: 'Projection executed.', evidenceId: 'pevt_runtime_planned' },
      { id: 'runner-dispatch-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: 'pevt_runtime_planned' },
      { id: 'queue-task-lease-still-forbidden', status: 'pass', detail: 'Queue/task/lease forbidden.', evidenceId: 'pevt_runtime_planned' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_runtime_planned' },
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'queue_mutation', 'task_mutation', 'lease_release', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_post_mutation_verify_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_runtime_planned', label: 'checkpoint.restore.runtime_resume.planned' }],
    generatedAt: 1,
  }
}
