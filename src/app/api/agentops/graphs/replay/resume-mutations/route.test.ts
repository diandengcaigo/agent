import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeMutation: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeMutationResultSchema } from '@/shared/roadmap-domain-contracts'

import { POST } from './route'

describe('/api/agentops/graphs/replay/resume-mutations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('executes checkpoint resume mutation', async () => {
    service.executeCheckpointResumeMutation.mockResolvedValue(mutationResult())

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-mutations', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        approvalId: 'papr_resume',
        expectedVersion: 2,
        executedBy: 'operator',
        reason: 'Execute approved resume.',
      }),
    }))

    expect(response.status).toBe(200)
    expect(service.executeCheckpointResumeMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      expectedVersion: 2,
      executedBy: 'operator',
      reason: 'Execute approved resume.',
    })
    const body = await response.json()
    expect(CheckpointResumeMutationResultSchema.parse(body.result).status).toBe('executed')
  })

  it('maps blocked mutation to conflict', async () => {
    service.executeCheckpointResumeMutation.mockRejectedValue(
      new service.GraphRuntimeGateServiceError('Dry-run is blocked.', 'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE'),
    )

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-mutations', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        expectedVersion: 2,
        executedBy: 'operator',
      }),
    }))

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: 'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE' })
  })

  it('rejects invalid body', async () => {
    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-mutations', {
      method: 'POST',
      body: JSON.stringify({ projectId: 'prj_1' }),
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeMutation).not.toHaveBeenCalled()
  })
})

function mutationResult() {
  return {
    id: 'crma_prdv_1',
    projectId: 'prj_1',
    status: 'executed',
    executionDryRunId: 'cred_papr_resume',
    writePlanId: 'crwp_papr_resume',
    idempotencyKey: 'checkpoint_resume:prj_1:pchk_1:papr_resume:v2',
    recoveryDecisionId: 'prdv_1',
    resumeApprovalId: 'papr_resume',
    approvalStatus: 'EXECUTED',
    approvalVersion: 3,
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_1',
    executedWrites: 3,
    writeOrder: [
      'verify_approval_version',
      'insert_checkpoint_resume_decision',
      'mark_resume_approval_executed',
      'append_audit_evidence',
      'verify_resume_result',
    ],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch'],
    executionPolicy: 'mutation_adapter_no_runtime_resume',
    evidence: [{ kind: 'approval', id: 'papr_resume', label: 'APPROVED' }],
    executedAt: 1,
  }
}
