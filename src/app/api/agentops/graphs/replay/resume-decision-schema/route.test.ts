import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeDecisionSchemaGate: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeDecisionSchemaGateSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-decision-schema', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume decision schema gate', async () => {
    service.getCheckpointResumeDecisionSchemaGate.mockResolvedValue(schemaGate())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-decision-schema?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeDecisionSchemaGate).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_resume' })
    const body = await response.json()
    expect(CheckpointResumeDecisionSchemaGateSchema.parse(body.gate).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-decision-schema'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeDecisionSchemaGate).not.toHaveBeenCalled()
  })
})

function schemaGate() {
  return {
    id: 'crdsg_papr_resume',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    adapterSpikeId: 'cras_papr_resume',
    resumeApprovalId: 'papr_resume',
    expectedApprovalVersion: 2,
    checkpointId: 'pchk_1',
    targetTable: 'project_recovery_decisions',
    targetAction: 'checkpoint_resume',
    actionSupported: true,
    futureWriteContract: {
      requiredFields: ['projectId', 'checkpointId', 'action', 'status', 'actorId', 'reason', 'payload', 'createdAt'],
      requiredPayloadFields: ['resumeApprovalId', 'expectedApprovalVersion', 'checkpointId', 'adapterSpikeId'],
      allowedStatuses: ['applied', 'noop', 'failed'],
      idempotency: 'approval_version_plus_checkpoint',
    },
    validationChecks: [
      { id: 'checkpoint-resume-action-supported', status: 'pass', detail: 'Action is supported.' },
    ],
    executionPolicy: 'schema_gate_only_no_mutation',
    evidence: [{ kind: 'approval', id: 'papr_resume', label: 'APPROVED' }],
    generatedAt: 1,
  }
}
