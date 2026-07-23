import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeAdapterSpike: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeAdapterSpikeSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-adapter-spikes', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume adapter spike', async () => {
    service.getCheckpointResumeAdapterSpike.mockResolvedValue(adapterSpike())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-adapter-spikes?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeAdapterSpike).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_resume' })
    const body = await response.json()
    expect(CheckpointResumeAdapterSpikeSchema.parse(body.spike).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-adapter-spikes'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeAdapterSpike).not.toHaveBeenCalled()
  })
})

function adapterSpike() {
  return {
    id: 'cras_papr_resume',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    resumeExecutionGateId: 'cprx_papr_resume',
    resumeApprovalId: 'papr_resume',
    expectedApprovalVersion: 2,
    checkpointId: 'pchk_1',
    targetAction: 'checkpoint_resume',
    schemaDecision: {
      targetTable: 'project_recovery_decisions',
      requiredAction: 'checkpoint_resume',
      migrationRequired: true,
      reason: 'Real mutation needs an explicit recovery decision action.',
    },
    versionGuard: {
      approvalExpectedVersion: 2,
      singleProject: true,
      singleCheckpoint: true,
      staleVersionBehavior: 'reject',
    },
    auditPlan: ['Record resume approval evidence.'],
    rollbackPlan: ['Reject stale execution attempts.'],
    forbiddenRuntimeActions: ['agentrunner_dispatch'],
    executionPolicy: 'adapter_spike_only_no_mutation',
    evidence: [{ kind: 'approval', id: 'papr_resume', label: 'APPROVED' }],
    generatedAt: 1,
  }
}
