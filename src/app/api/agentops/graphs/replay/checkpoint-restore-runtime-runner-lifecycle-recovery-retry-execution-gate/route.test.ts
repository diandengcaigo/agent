import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-gate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns retry execution gate', async () => {
    const gate = retryExecutionGate()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate.mockResolvedValue(gate)

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-gate?projectId=prj_1&recoveryApprovalId=papr_recovery'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ gate })
  })

  it('uses approvalId alias for recoveryApprovalId', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate.mockResolvedValue(retryExecutionGate())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-gate?projectId=prj_1&approvalId=papr_alias'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_alias',
    })
  })

  it('rejects missing project id', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-gate'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate).not.toHaveBeenCalled()
  })
})

function retryExecutionGate() {
  return {
    id: 'crcrrlrreg_crcrrlrrpmv_1',
    projectId: 'prj_1',
    status: 'ready',
    canEnterRetryExecutionGate: true,
    issueCount: 0,
    blockedReasons: [],
    retryPostMutationVerificationId: 'crcrrlrrpmv_1',
    retryPostMutationVerificationStatus: 'ready',
    retryMutationAuditEventId: 'evt_retry',
    retryMutationOutboxId: 'outbox_retry',
    retryMutationIdempotencyKey: 'retry_mutation_key',
    retryExecutionPlanId: 'crcrrlrrep_1',
    retryExecutionIdempotencyKey: 'retry_execution_key',
    recoveryMutationAuditEventId: 'evt_recovery',
    recoveryMutationOutboxId: 'outbox_recovery',
    recoveryApprovalId: 'papr_recovery',
    recoveryPlanId: 'crcrrlrp_1',
    lifecycleCompletionVerificationId: 'crcrrlcv_1',
    runId: 'run_1',
    targetAction: 'manual_runner_retry_execution',
    targetEndpoint: '/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions',
    allowedRuntimeActions: ['operator_review_retry_execution_gate'],
    forbiddenRuntimeActions: ['agentrunner_retry', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_gate_only_no_retry',
    checks: [
      { id: 'retry-post-mutation-verification-ready', status: 'pass', detail: 'Verification ready.', evidenceId: 'crcrrlrrpmv_1' },
      { id: 'retry-intent-audit-event-present', status: 'pass', detail: 'Audit exists.', evidenceId: 'evt_retry' },
      { id: 'retry-intent-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'outbox_retry' },
      { id: 'retry-execution-plan-present', status: 'pass', detail: 'Plan exists.', evidenceId: 'crcrrlrrep_1' },
      { id: 'retry-execution-idempotency-key-present', status: 'pass', detail: 'Key exists.', evidenceId: 'crcrrlrrep_1' },
      { id: 'failed-run-context-present', status: 'pass', detail: 'Run exists.', evidenceId: 'run_1' },
      { id: 'operator-review-required', status: 'pass', detail: 'Operator review required.', evidenceId: 'crcrrlrrpmv_1' },
      { id: 'runner-retry-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: 'evt_retry' },
      { id: 'queue-lease-still-forbidden', status: 'pass', detail: 'Queue lease forbidden.', evidenceId: 'evt_retry' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'evt_retry' },
    ],
    evidence: [],
    generatedAt: 1,
  }
}
