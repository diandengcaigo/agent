import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  listProjectAgentGaps: vi.fn(),
  ProjectCapabilityServiceError: class extends Error {
    code: 'PROJECT_NOT_FOUND' | 'AGENT_GAP_NOT_FOUND'
    constructor(message: string, code: 'PROJECT_NOT_FOUND' | 'AGENT_GAP_NOT_FOUND') {
      super(message)
      this.code = code
    }
  },
}))

vi.mock('@/server/project-capability-service', () => service)

import { AgentDraftRecordSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/projects/[id]/agent-gaps', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns contracted queue-gap draft records', async () => {
    service.listProjectAgentGaps.mockResolvedValue([
      {
        id: 'agent-gap:task_1',
        source: 'queue_gap',
        requestedCapability: '代码实现',
        proposedAgentName: '代码工程师',
        roleBoundary: 'Focus on developer work for "Build API".',
        requiredTools: ['fs_read', 'fs_write', 'bash'],
        requiredMemoryScopes: ['project'],
        fitScore: 92,
        fitBand: 'ready',
        fitReasons: ['Requested capability matches the draft.'],
        approvalState: 'needs_user_approval',
        reviewApprovalId: null,
        reviewApprovalStatus: null,
        createdAt: 1,
      },
    ])

    const response = await GET(new Request('http://localhost/api/projects/prj_1/agent-gaps'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.listProjectAgentGaps).toHaveBeenCalledWith('prj_1')
    const body = await response.json()
    expect(AgentDraftRecordSchema.parse(body.gaps[0])).toMatchObject({
      id: 'agent-gap:task_1',
      source: 'queue_gap',
    })
  })

  it('maps missing projects to 404', async () => {
    service.listProjectAgentGaps.mockRejectedValue(
      new service.ProjectCapabilityServiceError('Project not found: prj_missing', 'PROJECT_NOT_FOUND'),
    )

    const response = await GET(new Request('http://localhost/api/projects/prj_missing/agent-gaps'), {
      params: Promise.resolve({ id: 'prj_missing' }),
    })

    expect(response.status).toBe(404)
  })
})
