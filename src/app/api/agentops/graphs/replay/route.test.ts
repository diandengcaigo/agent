import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  previewCheckpointReplay: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointReplayPreviewResultSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns a read-only checkpoint replay preview', async () => {
    service.previewCheckpointReplay.mockResolvedValue(replayPreview())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay?projectId=prj_1&checkpointId=pchk_1'))

    expect(response.status).toBe(200)
    expect(service.previewCheckpointReplay).toHaveBeenCalledWith({ projectId: 'prj_1', checkpointId: 'pchk_1' })
    const body = await response.json()
    expect(CheckpointReplayPreviewResultSchema.parse(body.replay).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay'))

    expect(response.status).toBe(400)
    expect(service.previewCheckpointReplay).not.toHaveBeenCalled()
  })
})

function replayPreview() {
  return {
    id: 'cpr_pchk_1',
    projectId: 'prj_1',
    checkpointId: 'pchk_1',
    checkpointLabel: 'Replay checkpoint',
    checkpointEventOrdinal: 10,
    currentEventOrdinal: 12,
    status: 'ready',
    compileStatus: 'ready',
    compileApprovalId: 'papr_compile',
    issueCount: 0,
    issues: [],
    steps: [
      {
        id: 'load-checkpoint',
        label: 'Load checkpoint snapshot',
        status: 'ready',
        detail: 'Checkpoint pchk_1 is available for preview.',
      },
    ],
    generatedAt: 1,
  }
}
