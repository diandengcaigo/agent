import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutation-dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry mutation dry-run', async () => {
    const dryRun = recoveryRetryMutationDryRun()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun.mockResolvedValue(dryRun)

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutation-dry-run?projectId=prj_1&recoveryApprovalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ dryRun })
  })

  it('accepts approvalId as a recovery approval alias', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun.mockResolvedValue(recoveryRetryMutationDryRun())

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutation-dry-run?projectId=prj_1&approvalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('rejects missing projectId', async () => {
    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutation-dry-run',
    ))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })
})

function recoveryRetryMutationDryRun() {
  return {
    id: 'crcrrlrrmdr_crcrrlrrep_crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryExecutionPlanId: 'crcrrlrrep_crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
    retryExecutionPlanStatus: 'ready',
    retryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:pevt_recovery',
    retryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run:key',
    duplicateRetryMutationEventId: null,
    recoveryMutationAuditEventId: 'pevt_recovery',
    recoveryMutationOutboxId: 'pout_recovery',
    recoveryApprovalId: 'papr_recovery',
    recoveryPlanId: 'crcrrlrp_run_1',
    lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    runId: 'run_1',
    expectedEffects: [
      { target: 'project_events', effect: 'append_manual_retry_requested_event', mode: 'future_mutation_only' },
      { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
    ],
    simulatedWriteOrder: ['verify_retry_execution_plan_ready', 'verify_retry_mutation_idempotency'],
    checks: [],
    forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
