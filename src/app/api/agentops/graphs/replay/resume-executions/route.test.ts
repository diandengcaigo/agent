import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointReplayResumeExecutionGate: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointReplayResumeExecutionGateSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-executions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint replay resume execution gate', async () => {
    service.getCheckpointReplayResumeExecutionGate.mockResolvedValue(resumeExecutionGate())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-executions?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointReplayResumeExecutionGate).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_resume' })
    const body = await response.json()
    expect(CheckpointReplayResumeExecutionGateSchema.parse(body.gate).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-executions'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointReplayResumeExecutionGate).not.toHaveBeenCalled()
  })
})

function resumeExecutionGate() {
  return {
    id: 'cprx_papr_resume',
    projectId: 'prj_1',
    status: 'ready',
    canEnterExecutionGate: true,
    blockedReasons: [],
    resumeApprovalId: 'papr_resume',
    resumeApprovalStatus: 'APPROVED',
    expectedApprovalVersion: 2,
    checkpointReplayDryRunId: 'cpdr_papr_replay',
    checkpointReplayCandidateId: 'cpec_papr_replay',
    candidateApprovalId: 'papr_replay',
    checkpointId: 'pchk_1',
    targetAction: 'checkpoint_resume',
    targetEndpoint: null,
    allowedRuntimeActions: ['operator_review_resume_gate'],
    forbiddenRuntimeActions: ['checkpoint_resume', 'agentrunner_dispatch'],
    executionPolicy: 'approved_resume_gate_no_runner_execution',
    evidence: [
      { kind: 'approval', id: 'papr_resume', label: 'APPROVED' },
    ],
    generatedAt: 1,
  }
}
