import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  requestCheckpointReplayResumeApproval: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/resume-approvals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('requests checkpoint replay resume approval', async () => {
    service.requestCheckpointReplayResumeApproval.mockResolvedValue({
      approval: resumeApproval(),
      created: true,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      approvalId: 'papr_candidate',
      requestedBy: 'operator',
      reason: 'Authorize future resume.',
    }))

    expect(response.status).toBe(201)
    expect(service.requestCheckpointReplayResumeApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_candidate',
      requestedBy: 'operator',
      reason: 'Authorize future resume.',
    })
    await expect(response.json()).resolves.toMatchObject({
      approval: { approvalId: 'papr_resume', checkpointReplayDryRunId: 'cpdr_papr_candidate' },
      created: true,
    })
  })

  it('returns existing checkpoint replay resume approval', async () => {
    service.requestCheckpointReplayResumeApproval.mockResolvedValue({
      approval: resumeApproval(),
      created: false,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ created: false })
  })

  it('maps blocked dry-run to 400', async () => {
    service.requestCheckpointReplayResumeApproval.mockRejectedValue(
      new service.GraphRuntimeGateServiceError('Checkpoint replay resume approval requires a ready replay dry-run.', 'GRAPH_RUNTIME_REPLAY_DRY_RUN_BLOCKED'),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_REPLAY_DRY_RUN_BLOCKED' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/resume-approvals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function resumeApproval() {
  return {
    id: 'cpra_resume_papr_resume',
    projectId: 'prj_1',
    approvalId: 'papr_resume',
    approvalStatus: 'REQUESTED',
    approvalVersion: 1,
    checkpointReplayDryRunId: 'cpdr_papr_candidate',
    checkpointReplayCandidateId: 'cpec_papr_candidate',
    candidateApprovalId: 'papr_candidate',
    checkpointId: 'pchk_1',
    requestedBy: 'operator',
    reason: 'Authorize future resume.',
    requestedAt: 3,
  }
}
