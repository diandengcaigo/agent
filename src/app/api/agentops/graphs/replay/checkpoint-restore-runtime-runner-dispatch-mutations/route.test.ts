import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-mutations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('executes checkpoint restore runtime runner dispatch mutation request', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation.mockResolvedValue(runnerDispatchMutation('executed'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerDispatch: true,
      reason: 'Record controlled runner handoff.',
    }))

    expect(response.status).toBe(201)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerDispatch: true,
      reason: 'Record controlled runner handoff.',
    })
    await expect(response.json()).resolves.toMatchObject({
      status: 'executed',
      auditEventId: 'pevt_runner_dispatch',
      outboxId: 'peob_runner_dispatch',
    })
  })

  it('requires the runner dispatch kill switch', async () => {
    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation).not.toHaveBeenCalled()
  })

  it('returns already applied runner dispatch mutation request', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation.mockResolvedValue(runnerDispatchMutation('already_applied'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ status: 'already_applied' })
  })

  it('maps non-executable runner dispatch mutation to 400', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner dispatch gate is not ready.',
        'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE',
      ),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-mutations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function runnerDispatchMutation(status: 'executed' | 'already_applied') {
  return {
    id: 'crcrrdm_pevt_runner_dispatch',
    projectId: 'prj_1',
    status,
    runnerDispatchGateId: 'crcrrdg_prd_1',
    runnerDispatchGateStatus: 'ready',
    runnerDispatchIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
    dispatchAuditEventId: 'pevt_dispatch',
    dispatchOutboxId: 'peob_dispatch',
    checkpointRestoreDecisionId: 'prd_1',
    runtimeExecutionPlanId: 'crcrep_prd_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    conversationId: 'conv_1',
    workspaceId: 'wsp_1',
    triggerMessageId: 'msg_1',
    agentId: 'agent_1',
    candidateRunArgs: {
      agentId: 'agent_1',
      conversationId: 'conv_1',
      triggerMessageId: 'msg_1',
      overridePrompt: 'Resume checkpoint restore runtime execution from verified dispatch intent.',
    },
    auditEventId: 'pevt_runner_dispatch',
    outboxId: status === 'executed' ? 'peob_runner_dispatch' : null,
    executedWrites: status === 'executed' ? 2 : 0,
    writeOrder: [
      'verify_runner_dispatch_gate_ready',
      'verify_runner_dispatch_kill_switch',
      'verify_runner_dispatch_idempotency',
      'append_runner_dispatch_requested_event',
      'enqueue_runner_dispatch_requested_evidence',
      'verify_runner_dispatch_mutation_result',
    ],
    killSwitchConfirmed: true,
    runnerDispatchExecutionMode: 'record_runner_dispatch_request_only_no_agentrunner_call',
    forbiddenRuntimeActions: ['agentrunner_run_call', 'bullmq_agent_run_enqueue'],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_mutation_request_only_no_agentrunner_call',
    evidence: [{ kind: 'handoff', id: 'pevt_runner_dispatch', label: 'checkpoint.restore.runtime_resume.runner_dispatch_requested' }],
    executedAt: 3,
  }
}
