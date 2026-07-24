import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeRestoreMutation: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeRestoreMutationResultSchema } from '@/shared/roadmap-domain-contracts'

import { POST } from './route'

describe('/api/agentops/graphs/replay/resume-restore-mutations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('records checkpoint resume restore mutation intent', async () => {
    service.executeCheckpointResumeRestoreMutation.mockResolvedValue(restoreMutationResult())

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-mutations', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        approvalId: 'papr_resume',
        expectedIdempotencyKey: 'checkpoint_restore:prj_1:pchk_1:prdv_1:papr_resume',
        executedBy: 'operator',
        reason: 'Record restore intent.',
      }),
    }))

    expect(response.status).toBe(200)
    expect(service.executeCheckpointResumeRestoreMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      expectedIdempotencyKey: 'checkpoint_restore:prj_1:pchk_1:prdv_1:papr_resume',
      executedBy: 'operator',
      reason: 'Record restore intent.',
    })
    const body = await response.json()
    expect(CheckpointResumeRestoreMutationResultSchema.parse(body.result).status).toBe('executed')
  })

  it('maps blocked restore mutation to conflict', async () => {
    service.executeCheckpointResumeRestoreMutation.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Restore dry-run is blocked.',
        'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE',
      ),
    )

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-mutations', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        expectedIdempotencyKey: 'checkpoint_restore:prj_1:pchk_1:prdv_1:papr_resume',
        executedBy: 'operator',
      }),
    }))

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: 'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE' })
  })

  it('rejects invalid body', async () => {
    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-mutations', {
      method: 'POST',
      body: JSON.stringify({ projectId: 'prj_1' }),
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeRestoreMutation).not.toHaveBeenCalled()
  })
})

function restoreMutationResult() {
  return {
    id: 'crrma_prdv_2',
    projectId: 'prj_1',
    status: 'executed',
    restoreMutationDryRunId: 'crrmd_prdv_1',
    restoreExecutionPlanId: 'crrep_prdv_1',
    idempotencyKey: 'checkpoint_restore:prj_1:pchk_1:prdv_1:papr_resume',
    recoveryDecisionId: 'prdv_2',
    sourceRecoveryDecisionId: 'prdv_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_1',
    executedWrites: 3,
    writeOrder: [
      'verify_restore_mutation_dry_run',
      'insert_checkpoint_restore_intent_decision',
      'append_restore_intent_audit_event',
      'enqueue_restore_intent_evidence',
      'verify_restore_intent_result',
    ],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch'],
    executionPolicy: 'restore_mutation_adapter_intent_only_no_runtime_restore',
    evidence: [{ kind: 'handoff', id: 'pevt_1', label: 'checkpoint.resume.restore.intent_recorded' }],
    executedAt: 1,
  }
}
