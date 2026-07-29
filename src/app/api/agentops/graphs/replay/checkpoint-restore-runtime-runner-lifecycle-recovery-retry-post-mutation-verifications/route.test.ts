import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-mutation-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns retry post-mutation verification', async () => {
    const verification = retryPostMutationVerification()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification.mockResolvedValue(verification)

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-mutation-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ verification })
  })

  it('uses approvalId alias for recoveryApprovalId', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification.mockResolvedValue(retryPostMutationVerification())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-mutation-verifications?projectId=prj_1&approvalId=papr_alias'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_alias',
    })
  })

  it('rejects missing project id', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-mutation-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification).not.toHaveBeenCalled()
  })
})

function retryPostMutationVerification() {
  return {
    id: 'crcrrlrrpmv_crcrrlrrmdr_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryMutationDryRunId: 'crcrrlrrmdr_1',
    retryMutationDryRunStatus: 'ready',
    retryMutationIdempotencyKey: 'retry_mutation_key',
    retryExecutionPlanId: 'crcrrlrrep_1',
    retryExecutionIdempotencyKey: 'retry_execution_key',
    recoveryMutationAuditEventId: 'evt_recovery',
    recoveryMutationOutboxId: 'outbox_recovery',
    recoveryApprovalId: 'papr_recovery',
    recoveryPlanId: 'crcrrlrp_1',
    lifecycleCompletionVerificationId: 'crcrrlcv_1',
    runId: 'run_1',
    auditEventId: 'evt_retry',
    outboxId: 'outbox_retry',
    graphProjectionStatus: 'executed',
    checks: [
      { id: 'retry-mutation-audit-event-present', status: 'pass', detail: 'Audit exists.', evidenceId: 'evt_retry' },
      { id: 'retry-mutation-audit-event-type-valid', status: 'pass', detail: 'Type valid.', evidenceId: 'evt_retry' },
      { id: 'retry-mutation-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'outbox_retry' },
      { id: 'retry-mutation-payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'evt_retry' },
      { id: 'graph-projection-executed', status: 'pass', detail: 'Graph executed.', evidenceId: 'evt_retry' },
      { id: 'runner-retry-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: 'evt_retry' },
      { id: 'queue-lease-still-forbidden', status: 'pass', detail: 'Queue lease forbidden.', evidenceId: 'evt_retry' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'evt_retry' },
    ],
    forbiddenRuntimeActions: ['agentrunner_retry', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_mutation_verify_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
