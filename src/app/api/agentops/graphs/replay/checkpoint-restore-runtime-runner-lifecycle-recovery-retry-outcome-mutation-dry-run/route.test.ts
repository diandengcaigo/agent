import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutation-dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry outcome mutation dry-run', async () => {
    const dryRun = recoveryOutcomeMutationDryRun()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun.mockResolvedValue(dryRun)

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutation-dry-run?projectId=prj_1&recoveryApprovalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ dryRun })
  })

  it('accepts approvalId as a recovery approval alias', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun.mockResolvedValue(recoveryOutcomeMutationDryRun())

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutation-dry-run?projectId=prj_1&approvalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('rejects missing projectId', async () => {
    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutation-dry-run',
    ))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })
})

function recoveryOutcomeMutationDryRun() {
  return {
    id: 'crcrrlromdr_crcrrlrrepe_crcrrlrop_crcrrlcv_run_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryOutcomeRecoveryExecutionPlanId: 'crcrrlrrepe_crcrrlrop_crcrrlcv_run_1',
    retryOutcomeRecoveryExecutionPlanStatus: 'ready',
    retryOutcomeRecoveryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan:key',
    retryOutcomeMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_dry_run:key',
    duplicateRetryOutcomeMutationEventId: null,
    retryOutcomeApprovalId: 'papr_recovery',
    retryOutcomeApprovalStatus: 'APPROVED',
    retryOutcomeApprovalVersion: 2,
    retryOutcomePlanId: 'crcrrlrop_run_1',
    retryOutcomePlanStatus: 'ready',
    retryOutcomePlanKind: 'manual_retry_recovery',
    retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
    retryLifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    retryRunId: 'run_1',
    recoveryRequired: true,
    expectedEffects: [
      { target: 'project_events', effect: 'append_manual_retry_outcome_recovery_requested_event', mode: 'future_mutation_only' },
      { target: 'project_event_outbox', effect: 'enqueue_manual_retry_outcome_recovery_evidence', mode: 'future_mutation_only' },
      { target: 'agent_runs', effect: 'preserve_retry_outcome_failure_evidence', mode: 'future_mutation_only' },
      { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
      { target: 'project_tasks', effect: 'no_requeue', mode: 'forbidden' },
      { target: 'worker_leases', effect: 'no_lease_mutation', mode: 'forbidden' },
      { target: 'langgraph_adapter', effect: 'no_langgraph_call', mode: 'forbidden' },
    ],
    simulatedWriteOrder: [
      'verify_retry_outcome_recovery_execution_plan_ready',
      'verify_retry_outcome_recovery_mutation_idempotency',
      'verify_no_duplicate_retry_outcome_mutation_event',
      'append_manual_retry_outcome_recovery_requested_event',
      'enqueue_manual_retry_outcome_recovery_evidence',
      'verify_retry_outcome_recovery_mutation_dry_run_result',
    ],
    checks: [
      {
        id: 'retry-outcome-recovery-execution-plan-ready',
        status: 'pass',
        detail: 'Retry outcome recovery execution plan is ready.',
        evidenceId: 'crcrrlrrepe_crcrrlrop_crcrrlcv_run_1',
      },
    ],
    forbiddenRuntimeActions: ['agentrunner_retry', 'runner_recovery_auto_requeue', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_dry_run_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
