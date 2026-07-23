import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeRestoreReadiness: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeRestoreReadinessSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-restore-readiness', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume restore readiness', async () => {
    service.getCheckpointResumeRestoreReadiness.mockResolvedValue(readiness())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-readiness?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeRestoreReadiness).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
    })
    const body = await response.json()
    expect(CheckpointResumeRestoreReadinessSchema.parse(body.readiness).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-readiness'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeRestoreReadiness).not.toHaveBeenCalled()
  })
})

function readiness() {
  return {
    id: 'crrr_prdv_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    postMutationVerificationId: 'crpv_prdv_1',
    postMutationVerificationStatus: 'ready',
    recoveryDecisionId: 'prdv_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    checkpointSnapshotAvailable: true,
    checkpointEventOrdinal: 3,
    currentEventOrdinal: 5,
    cursorDelta: 2,
    checkpointProjectVersion: 1,
    currentProjectVersion: 1,
    activeLeaseTaskIds: [],
    preResumeCheckpointId: 'pchk_1',
    checks: [
      {
        id: 'post-mutation-verification-ready',
        status: 'pass',
        detail: 'Verification ready.',
        evidenceId: 'crpv_prdv_1',
      },
      {
        id: 'runtime-still-gated',
        status: 'pass',
        detail: 'Runtime remains gated.',
        evidenceId: null,
      },
    ],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch'],
    executionPolicy: 'restore_readiness_only_no_runtime_resume',
    evidence: [{ kind: 'checkpoint', id: 'pchk_1', label: 'Checkpoint' }],
    generatedAt: 1,
  }
}
