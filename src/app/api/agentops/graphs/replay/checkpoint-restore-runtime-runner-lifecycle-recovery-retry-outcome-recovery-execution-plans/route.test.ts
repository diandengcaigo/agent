import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-recovery-execution-plans', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry outcome recovery execution plan', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan.mockResolvedValue(outcomeRecoveryExecutionPlan())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-recovery-execution-plans?projectId=prj_1&recoveryApprovalId=papr_retry_outcome'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_retry_outcome',
    })
    const body = await response.json()
    expect(
      CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanSchema.parse(body.plan).status,
    ).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-recovery-execution-plans'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan).not.toHaveBeenCalled()
  })
})

function outcomeRecoveryExecutionPlan() {
  return {
    id: 'crcrrlrrorep_crcrrlrrop_run_retry',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryOutcomeApprovalId: 'papr_retry_outcome',
    retryOutcomeApprovalStatus: 'APPROVED',
    retryOutcomeApprovalVersion: 2,
    retryOutcomePlanId: 'crcrrlrrop_run_retry',
    retryOutcomePlanStatus: 'ready',
    retryOutcomePlanKind: 'manual_retry_recovery',
    retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
    retryLifecycleCompletionVerificationId: 'crcrrlrrlcv_run_retry',
    retryRunId: 'run_retry',
    recoveryRequired: true,
    retryOutcomeRecoveryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan:crcrrlrrop_run_retry:papr_retry_outcome',
    targetAction: 'manual_runner_retry_outcome_recovery',
    plannedRecoverySteps: [
      'review_retry_runner_error_evidence',
      'classify_retry_failure_mode',
      'confirm_operator_retry_recovery_decision',
      'preserve_retry_run_output_evidence',
      'prepare_future_retry_mutation_inputs',
      'require_separate_retry_mutation_gate',
      'verify_no_auto_retry_from_execution_plan',
    ],
    writeOrder: [
      'verify_retry_outcome_approval_approved',
      'verify_manual_retry_recovery_plan_ready',
      'derive_retry_outcome_recovery_execution_idempotency_key',
      'prepare_future_retry_mutation_inputs',
      'require_separate_retry_mutation_gate',
    ],
    checks: [
      { id: 'retry-outcome-approval-approved', status: 'pass', detail: 'Approved.', evidenceId: 'papr_retry_outcome' },
      { id: 'retry-outcome-manual-recovery-plan-ready', status: 'pass', detail: 'Ready.', evidenceId: 'crcrrlrrop_run_retry' },
      { id: 'retry-outcome-manual-recovery-required', status: 'pass', detail: 'Required.', evidenceId: 'crcrrlrrlcv_run_retry' },
      { id: 'retry-run-id-present', status: 'pass', detail: 'Run present.', evidenceId: 'run_retry' },
      { id: 'retry-outcome-recovery-execution-idempotency-key-derived', status: 'pass', detail: 'Derived.', evidenceId: 'papr_retry_outcome' },
      { id: 'separate-mutation-gate-required', status: 'pass', detail: 'Separate gate required.', evidenceId: 'papr_retry_outcome' },
      { id: 'no-runner-retry-during-execution-plan', status: 'pass', detail: 'No retry.', evidenceId: 'run_retry' },
      { id: 'no-queue-lease-mutation-during-execution-plan', status: 'pass', detail: 'No queue mutation.', evidenceId: 'papr_retry_outcome' },
      { id: 'no-langgraph-execution-during-execution-plan', status: 'pass', detail: 'No LangGraph.', evidenceId: 'papr_retry_outcome' },
    ],
    allowedRuntimeActions: ['prepare_retry_outcome_recovery_execution_plan'],
    forbiddenRuntimeActions: ['additional_agentrunner_retry', 'agentrunner_retry', 'runner_recovery_auto_retry'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan_only_no_retry',
    evidence: [],
    generatedAt: 3,
  }
}
