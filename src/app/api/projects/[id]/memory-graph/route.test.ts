import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getProjectMemoryGraph: vi.fn(),
}))

vi.mock('@/server/project-memory-graph-service', () => service)

import { ProjectMemoryNodeSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/projects/[id]/memory-graph', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns project-scoped memory graph snapshot', async () => {
    service.getProjectMemoryGraph.mockResolvedValue({
      projectId: 'prj_1',
      nodes: [
        {
          id: 'memory:pm_1',
          projectId: 'prj_1',
          scope: 'project',
          kind: 'decision',
          title: 'Project facts stay isolated',
          summary: 'Facts are not inherited across projects.',
          sourceEvidence: [],
          inheritedFromGlobal: false,
          confidence: 0.9,
          updatedAt: 1,
        },
      ],
      edges: [],
      sourceSummary: { memoryCount: 1, taskCount: 0, eventCount: 0, artifactCount: 0 },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/memory-graph'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.getProjectMemoryGraph).toHaveBeenCalledWith('prj_1')
    const body = await response.json()
    expect(ProjectMemoryNodeSchema.parse(body.memoryGraph.nodes[0])).toMatchObject({
      scope: 'project',
      inheritedFromGlobal: false,
    })
  })
})
