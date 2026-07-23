import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointReplayExecutionCandidate: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointReplayExecutionCandidateSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/execution-candidates', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint replay execution candidate', async () => {
    service.getCheckpointReplayExecutionCandidate.mockResolvedValue(executionCandidate())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/execution-candidates?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointReplayExecutionCandidate).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_1' })
    const body = await response.json()
    expect(CheckpointReplayExecutionCandidateSchema.parse(body.candidate).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/execution-candidates'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointReplayExecutionCandidate).not.toHaveBeenCalled()
  })
})

function executionCandidate() {
  return {
    id: 'cpec_papr_1',
    projectId: 'prj_1',
    approvalId: 'papr_1',
    approvalStatus: 'APPROVED',
    approvalVersion: 2,
    checkpointId: 'pchk_1',
    compileApprovalId: 'papr_compile',
    status: 'ready',
    canExecute: true,
    blockedReason: null,
    targetAction: 'checkpoint_resume',
    targetEndpoint: null,
    executionPolicy: 'candidate_only_no_execution',
    evidence: [
      { kind: 'approval', id: 'papr_1', label: 'APPROVED' },
    ],
    createdAt: 3,
    generatedAt: 4,
  }
}
