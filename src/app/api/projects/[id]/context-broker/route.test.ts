import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getProjectContextBrokerSummary: vi.fn(),
}))

vi.mock('@/server/project-context-broker-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/context-broker', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the project context broker summary', async () => {
    service.getProjectContextBrokerSummary.mockResolvedValue({
      projectId: 'prj_1',
      primaryConversationId: 'conv_1',
      status: 'BLOCKED',
      reason: 'Conversation has no summary yet',
      blockers: ['Conversation has no summary yet'],
      nextStep: 'Run context compaction or continue working until a summary is created.',
      snapshot: { conversationId: 'conv_1' },
      mergePreview: { conversationId: 'conv_1', candidateMessageIds: [], candidateCount: 0 },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/context-broker'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      summary: {
        projectId: 'prj_1',
        primaryConversationId: 'conv_1',
        status: 'BLOCKED',
      },
    })
  })
})
