import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => {
  class AgentServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'AGENT_NOT_FOUND'
        | 'AGENT_BUILTIN_DELETE'
        | 'AGENT_CREATE_VALIDATION'
        | 'AGENT_UPDATE_VALIDATION'
        | 'AGENT_UPDATE_MISSING_ROW',
    ) {
      super(message)
      this.name = 'AgentServiceError'
    }
  }

  return {
    AgentServiceError,
    createCustomAgent: vi.fn(),
    listAgentsOrdered: vi.fn(),
  }
})

const reviewService = vi.hoisted(() => {
  class AgentDraftReviewServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'AGENT_DRAFT_REVIEW_NOT_FOUND'
        | 'AGENT_DRAFT_REVIEW_VERSION_CONFLICT'
        | 'AGENT_DRAFT_REVIEW_INVALID_INPUT'
        | 'AGENT_DRAFT_REVIEW_NOT_APPROVED',
    ) {
      super(message)
      this.name = 'AgentDraftReviewServiceError'
    }
  }

  return {
    AgentDraftReviewServiceError,
    requireApprovedGlobalAgentDraftReviewForCreate: vi.fn(),
    executeGlobalAgentDraftReview: vi.fn(),
  }
})

vi.mock('@/server/agent-service', () => service)
vi.mock('@/server/agent-draft-review-service', () => reviewService)

import { GET, POST } from './route'

function postRequest(body: unknown) {
  return new Request('http://localhost/api/agents', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/agents', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the live agent registry', async () => {
    service.listAgentsOrdered.mockResolvedValueOnce([
      { id: 'ag_1', name: 'Orchestrator' },
      { id: 'ag_2', name: 'PM 小灰' },
    ])

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.agents).toHaveLength(2)
    expect(body.agents[0].name).toBe('Orchestrator')
  })

  it('returns 400 for custom adapter validation errors', async () => {
    service.createCustomAgent.mockRejectedValueOnce(
      new service.AgentServiceError('Custom adapter requires modelProvider and modelId', 'AGENT_CREATE_VALIDATION'),
    )

    const response = await POST(
      postRequest({
        name: 'Agent',
        description: 'Desc',
        systemPrompt: 'Prompt',
        adapterName: 'custom',
      }),
    )

    expect(response.status).toBe(400)
  })

  it('returns 500 for unexpected create failures', async () => {
    service.createCustomAgent.mockRejectedValueOnce(new Error('db offline'))

    const response = await POST(
      postRequest({
        name: 'Agent',
        description: 'Desc',
        systemPrompt: 'Prompt',
        adapterName: 'custom',
        modelProvider: 'openai',
        modelId: 'gpt-4',
      }),
    )

    expect(response.status).toBe(500)
  })

  it('blocks draft-gated creation until the global review is approved', async () => {
    reviewService.requireApprovedGlobalAgentDraftReviewForCreate.mockRejectedValueOnce(
      new reviewService.AgentDraftReviewServiceError(
        'Global agent draft review agdrv_1 is REQUESTED, not APPROVED.',
        'AGENT_DRAFT_REVIEW_NOT_APPROVED',
      ),
    )

    const response = await POST(
      postRequest({
        name: 'Agent',
        description: 'Desc',
        systemPrompt: 'Prompt',
        adapterName: 'custom',
        modelProvider: 'openai',
        modelId: 'gpt-4',
        draftReviewId: 'agdrv_1',
      }),
    )

    expect(response.status).toBe(409)
    expect(service.createCustomAgent).not.toHaveBeenCalled()
  })

  it('marks an approved global review executed after creating a Nuwa draft agent', async () => {
    reviewService.requireApprovedGlobalAgentDraftReviewForCreate.mockResolvedValueOnce({
      id: 'agdrv_1',
      approvalVersion: 2,
    })
    service.createCustomAgent.mockResolvedValueOnce({ id: 'ag_1', name: 'Agent' })

    const response = await POST(
      postRequest({
        name: 'Agent',
        description: 'Desc',
        systemPrompt: 'Prompt',
        adapterName: 'custom',
        modelProvider: 'openai',
        modelId: 'gpt-4',
        draftReviewId: 'agdrv_1',
      }),
    )

    expect(response.status).toBe(201)
    expect(service.createCustomAgent).toHaveBeenCalledWith(
      expect.not.objectContaining({ draftReviewId: expect.any(String) }),
    )
    expect(reviewService.executeGlobalAgentDraftReview).toHaveBeenCalledWith('agdrv_1', {
      expectedVersion: 2,
      executedBy: 'operator',
      agentId: 'ag_1',
    })
  })
})
