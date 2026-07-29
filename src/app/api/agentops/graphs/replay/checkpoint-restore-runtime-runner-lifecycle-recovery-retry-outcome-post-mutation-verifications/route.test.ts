import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-post-mutation-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry outcome post-mutation verification', async () => {
    const verification = retryOutcomePostMutationVerification()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification.mockResolvedValue(
      verification,
    )

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-post-mutation-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ verification })
  })

  it('accepts approvalId as a recovery approval alias', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification.mockResolvedValue(
      retryOutcomePostMutationVerification(),
    )

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-post-mutation-verifications?projectId=prj_1&approvalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('rejects missing projectId', async () => {
    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-post-mutation-verifications',
    ))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })
})

function retryOutcomePostMutationVerification() {
  return {
    id: 'crcrrlrropmv_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryOutcomeMutationDryRunId: 'crcrrlromdr_1',
    retryOutcomeMutationDryRunStatus: 'ready',
    retryOutcomeMutationIdempotencyKey: 'retry_outcome_mutation_key',
    retryOutcomeRecoveryExecutionPlanId: 'crcrrlrreplan_1',
    retryOutcomeRecoveryExecutionIdempotencyKey: 'retry_outcome_recovery_execution_key',
    retryOutcomeApprovalId: 'papr_recovery',
    retryOutcomeApprovalStatus: 'APPROVED',
    retryOutcomeApprovalVersion: 1,
    retryOutcomePlanId: 'crcrrlrro_plan_1',
    retryOutcomePlanStatus: 'ready',
    retryOutcomePlanKind: 'manual_retry_recovery',
    retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
    retryLifecycleCompletionVerificationId: 'crcrrlrlcv_1',
    retryRunId: 'run_retry_1',
    auditEventId: 'evt_retry_outcome_mutation',
    outboxId: 'outbox_retry_outcome_mutation',
    graphProjectionStatus: 'executed',
    checks: [
      {
        id: 'retry-outcome-mutation-audit-event-present',
        status: 'pass',
        detail: 'Retry outcome audit event evt_retry_outcome_mutation exists.',
        evidenceId: 'evt_retry_outcome_mutation',
      },
      {
        id: 'retry-outcome-mutation-audit-event-type-valid',
        status: 'pass',
        detail: 'Retry outcome audit event evt_retry_outcome_mutation is checkpoint.restore.runtime_runner.lifecycle_recovery.retry_outcome_requested.',
        evidenceId: 'evt_retry_outcome_mutation',
      },
      {
        id: 'retry-outcome-mutation-outbox-present',
        status: 'pass',
        detail: 'Retry outcome outbox outbox_retry_outcome_mutation exists for event evt_retry_outcome_mutation.',
        evidenceId: 'outbox_retry_outcome_mutation',
      },
      {
        id: 'retry-outcome-mutation-payload-complete',
        status: 'pass',
        detail: 'Retry outcome dry-run payload is complete.',
        evidenceId: 'evt_retry_outcome_mutation',
      },
      {
        id: 'graph-projection-executed',
        status: 'pass',
        detail: 'Graph projection reports the retry outcome mutation as executed.',
        evidenceId: 'evt_retry_outcome_mutation',
      },
      {
        id: 'runner-retry-still-forbidden',
        status: 'pass',
        detail: 'Agent runner retry remains forbidden.',
        evidenceId: null,
      },
      {
        id: 'queue-lease-still-forbidden',
        status: 'pass',
        detail: 'Queue and lease mutations remain forbidden.',
        evidenceId: null,
      },
      {
        id: 'langgraph-still-forbidden',
        status: 'pass',
        detail: 'LangGraph adapter remains forbidden.',
        evidenceId: null,
      },
    ],
    forbiddenRuntimeActions: ['agentrunner_retry', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'project_event_dispatch_write', 'project_outbox_write', 'langgraph_adapter', 'node_retry', 'remote_runner_execution'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_post_mutation_verify_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
