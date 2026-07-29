import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGateSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-gate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume runner dispatch gate', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate.mockResolvedValue(runnerDispatchGate())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-gate?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGateSchema.parse(body.gate).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-gate'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate).not.toHaveBeenCalled()
  })
})

function runnerDispatchGate() {
  return {
    id: 'crcrrdg_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    postDispatchVerificationId: 'crcrpdv_prdv_restore_applied',
    postDispatchVerificationStatus: 'ready',
    dispatchAuditEventId: 'pevt_dispatch_requested',
    dispatchOutboxId: 'pobx_dispatch_requested',
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    runtimeExecutionPlanId: 'crcrep_prdv_restore_applied',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    conversationId: 'conv_1',
    workspaceId: 'wsp_1',
    triggerMessageId: 'msg_1',
    agentId: 'agent_1',
    runnerDispatchMode: 'agentrunner_run_args_ready',
    candidateRunArgs: {
      agentId: 'agent_1',
      conversationId: 'conv_1',
      triggerMessageId: 'msg_1',
      overridePrompt: 'Resume checkpoint restore runtime execution from verified dispatch intent.',
    },
    checks: [
      { id: 'post-dispatch-verification-ready', status: 'pass', detail: 'Verification ready.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'project-conversation-bound', status: 'pass', detail: 'Conversation bound.', evidenceId: 'conv_1' },
      { id: 'conversation-workspace-present', status: 'pass', detail: 'Workspace present.', evidenceId: 'wsp_1' },
      { id: 'trigger-message-present', status: 'pass', detail: 'Trigger message present.', evidenceId: 'msg_1' },
      { id: 'runner-agent-resolved', status: 'pass', detail: 'Agent resolved.', evidenceId: 'agent_1' },
      { id: 'candidate-run-args-complete', status: 'pass', detail: 'Run args complete.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'kill-switch-required', status: 'pass', detail: 'Kill switch required.', evidenceId: 'pevt_dispatch_requested' },
      { id: 'no-agentrunner-call-during-gate', status: 'pass', detail: 'No AgentRunner call.', evidenceId: null },
      { id: 'no-runner-queue-mutation-during-gate', status: 'pass', detail: 'No queue mutation.', evidenceId: null },
      { id: 'no-lease-mutation-during-gate', status: 'pass', detail: 'No lease mutation.', evidenceId: null },
    ],
    allowedRuntimeActions: ['prepare_agentrunner_run_args'],
    forbiddenRuntimeActions: ['agentrunner_run_call', 'bullmq_agent_run_enqueue', 'native_dispatch_queue_enqueue', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_gate_only_no_agentrunner_call',
    evidence: [{ kind: 'handoff', id: 'pevt_dispatch_requested', label: 'checkpoint.restore.runtime_resume.dispatch_requested' }],
    generatedAt: 1,
  }
}
