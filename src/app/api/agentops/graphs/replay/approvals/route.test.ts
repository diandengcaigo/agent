import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  requestCheckpointReplayApproval: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/approvals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('requests checkpoint replay approval', async () => {
    service.requestCheckpointReplayApproval.mockResolvedValue({
      approval: replayApproval(),
      created: true,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      checkpointId: 'pchk_1',
      requestedBy: 'operator',
      reason: 'Approve preview.',
    }))

    expect(response.status).toBe(201)
    expect(service.requestCheckpointReplayApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      checkpointId: 'pchk_1',
      requestedBy: 'operator',
      reason: 'Approve preview.',
    })
    await expect(response.json()).resolves.toMatchObject({
      approval: { approvalId: 'papr_1', checkpointReplayPreviewId: 'cpr_pchk_1' },
      created: true,
    })
  })

  it('returns existing checkpoint replay approval', async () => {
    service.requestCheckpointReplayApproval.mockResolvedValue({
      approval: replayApproval(),
      created: false,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ created: false })
  })

  it('maps blocked replay preview to 400', async () => {
    service.requestCheckpointReplayApproval.mockRejectedValue(
      new service.GraphRuntimeGateServiceError('Checkpoint replay approval requires a ready replay preview.', 'GRAPH_RUNTIME_REPLAY_PREVIEW_BLOCKED'),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_REPLAY_PREVIEW_BLOCKED' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/approvals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function replayApproval() {
  return {
    id: 'cpra_papr_1',
    projectId: 'prj_1',
    approvalId: 'papr_1',
    approvalStatus: 'REQUESTED',
    approvalVersion: 1,
    checkpointReplayPreviewId: 'cpr_pchk_1',
    checkpointId: 'pchk_1',
    compileApprovalId: 'papr_compile',
    requestedBy: 'operator',
    reason: 'Approve preview.',
    requestedAt: 3,
  }
}
