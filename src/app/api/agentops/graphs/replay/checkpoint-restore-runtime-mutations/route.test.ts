import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeMutationResultSchema } from '@/shared/roadmap-domain-contracts'

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-mutations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('records checkpoint restore runtime resume planned evidence', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation.mockResolvedValue(mutationResult())

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-mutations', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        approvalId: 'papr_1',
        expectedIdempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_1:papr_1',
        executedBy: 'operator',
        reason: 'Plan runtime resume.',
      }),
    }))

    expect(response.status).toBe(200)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
      expectedIdempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_1:papr_1',
      executedBy: 'operator',
      reason: 'Plan runtime resume.',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeMutationResultSchema.parse(body.result).status).toBe('executed')
  })

  it('requires a valid body', async () => {
    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-mutations', {
      method: 'POST',
      body: JSON.stringify({ projectId: 'prj_1' }),
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation).not.toHaveBeenCalled()
  })

  it('maps idempotency conflict to conflict', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_IDEMPOTENCY_CONFLICT',
        'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_IDEMPOTENCY_CONFLICT',
      ),
    )

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-mutations', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        expectedIdempotencyKey: 'wrong',
        executedBy: 'operator',
      }),
    }))

    expect(response.status).toBe(409)
  })
})

function mutationResult() {
  return {
    id: 'crcrm_pevt_1',
    projectId: 'prj_1',
    status: 'executed',
    runtimeDryRunId: 'crcrd_prdv_1',
    runtimeExecutionPlanId: 'crcrep_prdv_1',
    idempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_1:papr_1',
    checkpointRestoreDecisionId: 'prdv_1',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_1',
    outboxId: 'pevo_1',
    executedWrites: 2,
    writeOrder: [
      'verify_runtime_resume_dry_run',
      'append_runtime_resume_planned_audit_event',
      'enqueue_runtime_resume_planned_evidence',
      'verify_runtime_resume_planned_result',
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_mutation_adapter_planned_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_1', label: 'checkpoint.restore.runtime_resume.planned' }],
    executedAt: 1,
  }
}
