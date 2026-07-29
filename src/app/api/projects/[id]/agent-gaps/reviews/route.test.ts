import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  requestProjectAgentGapReview: vi.fn(),
  ProjectCapabilityServiceError: class extends Error {
    code:
      | 'PROJECT_NOT_FOUND'
      | 'AGENT_GAP_NOT_FOUND'
      | 'AGENT_GAP_BLOCKED'
      | 'AGENT_GAP_REVIEW_NOT_REQUESTABLE'
      | 'AGENT_GAP_INVALID_INPUT'

    constructor(
      message: string,
      code:
        | 'PROJECT_NOT_FOUND'
        | 'AGENT_GAP_NOT_FOUND'
        | 'AGENT_GAP_BLOCKED'
        | 'AGENT_GAP_REVIEW_NOT_REQUESTABLE'
        | 'AGENT_GAP_INVALID_INPUT',
    ) {
      super(message)
      this.code = code
    }
  },
}))

vi.mock('@/server/project-capability-service', () => service)

import { POST } from './route'

describe('/api/projects/[id]/agent-gaps/reviews', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('requests a queue-gap draft review', async () => {
    service.requestProjectAgentGapReview.mockResolvedValue({
      review: {
        id: 'agdr_papr_1',
        projectId: 'prj_1',
        agentGapId: 'agent-gap:task_1',
        approvalId: 'papr_1',
        approvalStatus: 'REQUESTED',
        approvalVersion: 1,
        requestedBy: 'operator',
        reason: 'Need human review.',
        proposedAgentName: '代码工程师',
        requestedAt: 3,
      },
      created: true,
    })

    const response = await POST(
      jsonRequest({
        requestedBy: 'operator',
        reason: 'Need human review.',
        proposal: proposalBody(),
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.requestProjectAgentGapReview).toHaveBeenCalledWith({
      projectId: 'prj_1',
      requestedBy: 'operator',
      reason: 'Need human review.',
      proposal: expect.objectContaining({ id: 'agent-gap:task_1' }),
    })
  })

  it('returns an existing review when idempotent', async () => {
    service.requestProjectAgentGapReview.mockResolvedValue({
      review: {
        id: 'agdr_papr_1',
        projectId: 'prj_1',
        agentGapId: 'agent-gap:task_1',
        approvalId: 'papr_1',
        approvalStatus: 'REQUESTED',
        approvalVersion: 1,
        requestedBy: 'operator',
        reason: null,
        proposedAgentName: '代码工程师',
        requestedAt: 3,
      },
      created: false,
    })

    const response = await POST(
      jsonRequest({
        requestedBy: 'operator',
        proposal: proposalBody(),
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
  })

  it('maps missing gaps to 404', async () => {
    service.requestProjectAgentGapReview.mockRejectedValue(
      new service.ProjectCapabilityServiceError('Missing gap', 'AGENT_GAP_NOT_FOUND'),
    )

    const response = await POST(
      jsonRequest({
        requestedBy: 'operator',
        proposal: proposalBody(),
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(404)
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/agent-gaps/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function proposalBody() {
  return {
    id: 'agent-gap:task_1',
    source: 'queue_gap',
    requestedCapability: '代码实现',
    proposedAgentName: '代码工程师',
    roleBoundary: 'Focus on developer work for "Build API".',
    requiredTools: ['fs_read', 'fs_write', 'bash'],
    requiredMemoryScopes: ['project'],
    fitScore: 91,
    fitBand: 'ready',
    fitReasons: ['Requested capability matches the draft.'],
    approvalState: 'draft',
    reviewApprovalId: null,
    reviewApprovalStatus: null,
    createdAt: 1,
  }
}
