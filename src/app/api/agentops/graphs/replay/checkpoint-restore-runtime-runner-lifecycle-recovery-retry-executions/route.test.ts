import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('executes lifecycle recovery retry execution adapter', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter.mockResolvedValue(retryExecutionAdapter('executed'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      executedBy: 'operator',
      confirmRetryExecution: true,
      reason: 'Start controlled retry.',
    }))

    expect(response.status).toBe(201)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      executedBy: 'operator',
      confirmRetryExecution: true,
      reason: 'Start controlled retry.',
    })
    await expect(response.json()).resolves.toMatchObject({
      status: 'executed',
      retryRunId: 'run_retry_1',
      auditEventId: 'pevt_retry_execution',
    })
  })

  it('requires retry execution confirmation', async () => {
    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      executedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter).not.toHaveBeenCalled()
  })

  it('returns already applied lifecycle recovery retry execution adapter result', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter.mockResolvedValue(retryExecutionAdapter('already_applied'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      executedBy: 'operator',
      confirmRetryExecution: true,
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ status: 'already_applied' })
  })

  it('maps non-executable retry execution to 400', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner lifecycle recovery retry execution gate is not ready.',
        'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE',
      ),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      executedBy: 'operator',
      confirmRetryExecution: true,
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function retryExecutionAdapter(status: 'executed' | 'already_applied') {
  return {
    id: 'crcrrlrrea_pevt_retry_execution',
    projectId: 'prj_1',
    status,
    retryExecutionGateId: 'crcrrlrreg_1',
    retryExecutionGateStatus: 'ready',
    retryExecutionIdempotencyKey: 'retry_execution_key',
    retryExecutionStartedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
    retryMutationAuditEventId: 'pevt_retry',
    retryMutationOutboxId: 'pout_retry',
    retryExecutionPlanId: 'crcrrlrrep_1',
    sourceRunId: 'run_failed_1',
    retryRunId: 'run_retry_1',
    conversationId: 'conv_1',
    agentId: 'agent_1',
    triggerMessageId: 'msg_1',
    retryExecutionMode: 'call_agentrunner_run_for_manual_retry',
    retryRunArgs: {
      agentId: 'agent_1',
      conversationId: 'conv_1',
      triggerMessageId: 'msg_1',
      overridePrompt: 'Retry checkpoint restore runtime runner lifecycle recovery from verified retry intent evidence.',
    },
    auditEventId: 'pevt_retry_execution',
    outboxId: status === 'executed' ? 'pout_retry_execution' : null,
    executedWrites: status === 'executed' ? 2 : 0,
    writeOrder: [
      'verify_retry_execution_gate_ready',
      'verify_retry_execution_idempotency',
      'load_failed_run_context',
      'call_agentrunner_run_for_manual_retry',
      'append_retry_execution_started_event',
      'enqueue_retry_execution_started_evidence',
      'verify_retry_execution_adapter_result',
    ],
    killSwitchConfirmed: true,
    forbiddenRuntimeActions: ['runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_adapter_agentrunner_run_only',
    evidence: [{ kind: 'run', id: 'run_retry_1', label: 'AgentRunner retry run' }],
    executedAt: 1,
  }
}
