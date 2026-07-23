import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  compileApprovedGraphDraft: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { RuntimePlanCompileResultSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/compile', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns a read-only runtime plan compile result', async () => {
    service.compileApprovedGraphDraft.mockResolvedValue(compileResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/compile?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.compileApprovedGraphDraft).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_1' })
    const body = await response.json()
    expect(RuntimePlanCompileResultSchema.parse(body.compile).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/compile'))

    expect(response.status).toBe(400)
    expect(service.compileApprovedGraphDraft).not.toHaveBeenCalled()
  })
})

function compileResult() {
  return {
    id: 'gpc_papr_1',
    projectId: 'prj_1',
    graphId: 'graph_prj_1',
    graphVersion: 1,
    graphDraftEventId: 'pevt_1',
    approvalId: 'papr_1',
    status: 'ready',
    nodeCount: 2,
    edgeCount: 1,
    checks: [
      {
        id: 'unique-node-ids',
        label: 'Node ids are unique',
        status: 'pass',
        detail: '2 unique nodes.',
      },
    ],
    plan: {
      entryNodeId: 'graph:prj_1:planner',
      nodeIds: ['graph:prj_1:planner', 'graph:prj_1:task:ptsk_1'],
      edgeIds: ['edge:prj_1:planner:ptsk_1'],
      humanGateNodeIds: [],
      checkpointNodeIds: [],
      executionPolicy: 'compile_only_no_execution',
    },
  }
}
