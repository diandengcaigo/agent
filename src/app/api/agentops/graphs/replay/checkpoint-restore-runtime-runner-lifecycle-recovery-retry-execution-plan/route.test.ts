import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-plan', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry execution plan', async () => {
    const plan = recoveryRetryExecutionPlan()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan.mockResolvedValue(plan)

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-plan?projectId=prj_1&recoveryApprovalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ plan })
  })

  it('accepts approvalId as a recovery approval alias', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan.mockResolvedValue(recoveryRetryExecutionPlan())

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-plan?projectId=prj_1&approvalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('rejects missing projectId', async () => {
    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-plan',
    ))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })
})

function recoveryRetryExecutionPlan() {
  return {
    id: 'crcrrlrrep_crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    postMutationVerificationId: 'crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
    postMutationVerificationStatus: 'ready',
    recoveryMutationAuditEventId: 'pevt_recovery',
    recoveryMutationOutboxId: 'pout_recovery',
    recoveryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:key',
    recoveryApprovalId: 'papr_recovery',
    recoveryPlanId: 'crcrrlrp_run_1',
    lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    runId: 'run_1',
    retryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:pevt_recovery',
    targetAction: 'manual_runner_retry_execution',
    retryExecutionSteps: ['verify_recovery_intent_evidence_ready'],
    writeOrder: ['verify_post_mutation_verification_ready'],
    retryRequest: {
      sourceRunId: 'run_1',
      recoveryApprovalId: 'papr_recovery',
      recoveryPlanId: 'crcrrlrp_run_1',
      reason: 'Manual operator retry requires a separate retry mutation gate after verified recovery intent evidence.',
      mode: 'manual_operator_retry_required',
    },
    rollbackPrerequisites: ['retry_mutation_not_yet_executed'],
    humanConfirmationPoints: ['confirm_retry_reason'],
    checks: [],
    allowedRuntimeActions: ['prepare_retry_execution_plan'],
    forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
