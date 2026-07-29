import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-execution-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry post-execution verification', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification.mockResolvedValue(postExecutionVerification())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-execution-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-execution-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification).not.toHaveBeenCalled()
  })
})

function postExecutionVerification() {
  return {
    id: 'crcrrlrrpev_pevt_retry_execution',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryExecutionAuditEventId: 'pevt_retry_execution',
    retryExecutionOutboxId: 'pobx_retry_execution',
    retryExecutionGateId: 'crcrrlrreg_1',
    retryExecutionIdempotencyKey: 'retry_execution_key',
    retryExecutionStartedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
    retryMutationAuditEventId: 'pevt_retry_mutation',
    retryMutationOutboxId: 'pobx_retry_mutation',
    retryExecutionPlanId: 'crcrrlrrep_1',
    sourceRunId: 'run_failed',
    retryRunId: 'run_retry',
    conversationId: 'conv_1',
    agentId: 'agent_1',
    triggerMessageId: 'msg_1',
    agentRunStatus: 'running',
    graphProjectionStatus: 'executed',
    checks: [
      { id: 'retry-execution-audit-event-present', status: 'pass', detail: 'Audit event exists.', evidenceId: 'pevt_retry_execution' },
      { id: 'retry-execution-audit-event-type-valid', status: 'pass', detail: 'Type valid.', evidenceId: 'pevt_retry_execution' },
      { id: 'retry-execution-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pobx_retry_execution' },
      { id: 'retry-execution-payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'pevt_retry_execution' },
      { id: 'retry-run-id-present', status: 'pass', detail: 'Run id present.', evidenceId: 'run_retry' },
      { id: 'retry-agent-run-row-present', status: 'pass', detail: 'Agent run exists.', evidenceId: 'run_retry' },
      { id: 'retry-agent-run-lineage-valid', status: 'pass', detail: 'Lineage valid.', evidenceId: 'run_retry' },
      { id: 'graph-projection-executed', status: 'pass', detail: 'Projection executed.', evidenceId: 'pevt_retry_execution' },
      { id: 'runner-queue-still-forbidden', status: 'pass', detail: 'Queue forbidden.', evidenceId: 'pevt_retry_execution' },
      { id: 'task-worker-lease-still-forbidden', status: 'pass', detail: 'Lease forbidden.', evidenceId: 'pevt_retry_execution' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_retry_execution' },
    ],
    forbiddenRuntimeActions: ['runner_recovery_auto_requeue', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_execution_verify_only_no_mutation',
    evidence: [{ kind: 'run', id: 'run_retry', label: 'AgentRunner retry run' }],
    generatedAt: 1,
  }
}
