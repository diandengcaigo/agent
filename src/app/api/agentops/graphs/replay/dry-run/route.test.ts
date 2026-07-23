import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  previewCheckpointReplayDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointReplayDryRunSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint replay dry-run preview', async () => {
    service.previewCheckpointReplayDryRun.mockResolvedValue(dryRun())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/dry-run?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.previewCheckpointReplayDryRun).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_1' })
    const body = await response.json()
    expect(CheckpointReplayDryRunSchema.parse(body.dryRun).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/dry-run'))

    expect(response.status).toBe(400)
    expect(service.previewCheckpointReplayDryRun).not.toHaveBeenCalled()
  })
})

function dryRun() {
  return {
    id: 'cpdr_papr_1',
    projectId: 'prj_1',
    candidateId: 'cpec_papr_1',
    approvalId: 'papr_1',
    checkpointId: 'pchk_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    checkpointEventOrdinal: 10,
    currentEventOrdinal: 12,
    cursorDelta: 2,
    impacts: [
      {
        id: 'checkpoint-snapshot',
        domain: 'checkpoint',
        status: 'simulated',
        detail: 'Checkpoint pchk_1 would be inspected for a future resume gate.',
        expectedWrites: 0,
      },
    ],
    executionPolicy: 'dry_run_only_no_execution',
    generatedAt: 1,
  }
}
