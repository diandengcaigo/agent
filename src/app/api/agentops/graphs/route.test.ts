import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getGraphRuntimeGateSnapshot: vi.fn(),
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GraphRuntimeGateSnapshotSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns graph runtime gate snapshot', async () => {
    service.getGraphRuntimeGateSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: { graphs: 1, nodes: 4, waitingHuman: 1, blocked: 0, checkpoints: 1 },
      graphs: [
        {
          id: 'graph_prj_1',
          graphName: 'Graph project graph draft',
          plannerNode: 'graph:prj_1:planner',
          executorNodes: ['graph:prj_1:task:ptsk_1'],
          routerNode: 'graph:prj_1:tool-router',
          humanGateNodes: ['graph:prj_1:approval:papr_1'],
          status: 'waiting_human',
          checkpointId: 'pchk_1',
          projectId: 'prj_1',
          projectName: 'Graph project',
          rootTaskId: 'ptsk_1',
          nodes: [
            node('graph:prj_1:planner', 'Planner', 'planner', 'complete', 'synthetic'),
            node('graph:prj_1:task:ptsk_1', 'Task', 'executor', 'running', 'task', 'ptsk_1'),
            node('graph:prj_1:approval:papr_1', 'Approval REQUESTED', 'human_gate', 'waiting_human', 'approval', 'papr_1'),
            node('graph:prj_1:checkpoint:pchk_1', 'Checkpoint', 'checkpoint', 'complete', 'checkpoint', 'pchk_1'),
          ],
          edges: [
            {
              id: 'edge:prj_1:planner:ptsk_1',
              fromNodeId: 'graph:prj_1:planner',
              toNodeId: 'graph:prj_1:task:ptsk_1',
              edgeType: 'plan_to_task',
              guard: 'Planner has a task draft.',
            },
          ],
          nextAction: 'Resolve human gates.',
          blockedReason: null,
          generatedAt: 1,
        },
      ],
    })

    const response = await GET()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(GraphRuntimeGateSnapshotSchema.parse(body.graphRuntimeGate).summary.graphs).toBe(1)
  })
})

function node(
  id: string,
  label: string,
  nodeType: 'planner' | 'executor' | 'tool_router' | 'human_gate' | 'checkpoint',
  status: 'pending' | 'running' | 'waiting_human' | 'blocked' | 'complete' | 'failed',
  source: 'project' | 'task' | 'approval' | 'checkpoint' | 'synthetic',
  sourceId: string | null = null,
) {
  return {
    id,
    label,
    nodeType,
    status,
    source,
    sourceId,
    detail: 'Node detail.',
    evidence: [],
  }
}
