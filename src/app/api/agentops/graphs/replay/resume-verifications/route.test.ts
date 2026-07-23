import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumePostMutationVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumePostMutationVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume post-mutation verification', async () => {
    service.getCheckpointResumePostMutationVerification.mockResolvedValue(verification())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-verifications?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumePostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
    })
    const body = await response.json()
    expect(CheckpointResumePostMutationVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumePostMutationVerification).not.toHaveBeenCalled()
  })
})

function verification() {
  return {
    id: 'crpv_prdv_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    recoveryDecisionId: 'prdv_1',
    resumeApprovalId: 'papr_resume',
    approvalStatus: 'EXECUTED',
    approvalVersion: 3,
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_1',
    outboxId: 'pobx_1',
    graphProjectionStatus: 'executed',
    checks: [
      {
        id: 'checkpoint-resume-decision-present',
        status: 'pass',
        detail: 'Decision exists.',
        evidenceId: 'prdv_1',
      },
      {
        id: 'runtime-still-gated',
        status: 'pass',
        detail: 'Runtime remains gated.',
        evidenceId: null,
      },
    ],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch'],
    executionPolicy: 'post_mutation_verify_only_no_runtime_resume',
    evidence: [{ kind: 'approval', id: 'papr_resume', label: 'EXECUTED' }],
    generatedAt: 1,
  }
}
