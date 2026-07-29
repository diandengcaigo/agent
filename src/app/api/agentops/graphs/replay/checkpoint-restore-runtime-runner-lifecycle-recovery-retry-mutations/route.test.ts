import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('executes checkpoint restore runtime runner lifecycle recovery retry mutation', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation.mockResolvedValue(mutationResult('executed'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'retry_mutation_key',
      executedBy: 'operator',
      confirmRetryIntent: true,
      reason: 'Record manual retry intent.',
    }))

    expect(response.status).toBe(201)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'retry_mutation_key',
      executedBy: 'operator',
      confirmRetryIntent: true,
      reason: 'Record manual retry intent.',
    })
    await expect(response.json()).resolves.toMatchObject({ result: { status: 'executed' } })
  })

  it('returns 200 for already applied retry mutation', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation.mockResolvedValue(mutationResult('already_applied'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'retry_mutation_key',
      confirmRetryIntent: true,
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ result: { status: 'already_applied' } })
  })

  it('rejects missing confirmation', async () => {
    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'retry_mutation_key',
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation).not.toHaveBeenCalled()
  })

  it('maps non-executable retry mutation to 400', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner lifecycle recovery retry mutation dry-run is not ready.',
        'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_NOT_EXECUTABLE',
      ),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'retry_mutation_key',
      confirmRetryIntent: true,
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_NOT_EXECUTABLE' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function mutationResult(status: 'executed' | 'already_applied') {
  return {
    id: 'crcrrlrrm_evt_1',
    projectId: 'prj_1',
    status,
    retryMutationDryRunId: 'crcrrlrrmdr_plan_1',
    retryMutationDryRunStatus: 'ready',
    retryMutationIdempotencyKey: 'retry_mutation_key',
    retryExecutionPlanId: 'crcrrlrrep_plan_1',
    retryExecutionIdempotencyKey: 'retry_execution_key',
    recoveryMutationAuditEventId: 'evt_recovery',
    recoveryMutationOutboxId: 'outbox_recovery',
    recoveryApprovalId: 'papr_recovery',
    recoveryPlanId: 'crcrrlrp_run_1',
    lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    runId: 'run_1',
    auditEventId: 'evt_retry',
    outboxId: status === 'executed' ? 'outbox_retry' : null,
    executedWrites: status === 'executed' ? 2 : 0,
    writeOrder: ['verify_retry_mutation_dry_run_ready', 'append_manual_retry_requested_event'],
    retryMutationMode: 'record_manual_retry_intent_only_no_retry',
    forbiddenRuntimeActions: ['agentrunner_retry'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry',
    evidence: [],
    executedAt: 1,
  }
}
