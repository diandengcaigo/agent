import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const service = vi.hoisted(() => ({
  getFederatedApprovalRecord: vi.fn(),
  getFederatedArtifactRecord: vi.fn(),
  getFederatedEvidenceRecord: vi.fn(),
}))

vi.mock('@/server/v9/federated-execution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/federated-execution')>()
  return {
    ...actual,
    getFederatedApprovalRecord: service.getFederatedApprovalRecord,
    getFederatedArtifactRecord: service.getFederatedArtifactRecord,
    getFederatedEvidenceRecord: service.getFederatedEvidenceRecord,
  }
})

import { GET as getApproval } from './approvals/[id]/route'
import { GET as getArtifact } from './artifacts/[id]/route'
import { GET as getEvidence } from './evidence/[id]/route'

describe('/api/v9/executions detail routes', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns 404 until both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await getApproval(
      new Request('http://localhost/api/v9/executions/approvals/approval-1?orgId=org-disabled', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'approval-1' }) },
    )

    expect(response.status).toBe(404)
  })

  it('returns approval, artifact, and evidence records when enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getFederatedApprovalRecord.mockResolvedValue({ id: 'approval-1', status: 'APPROVED' })
    service.getFederatedArtifactRecord.mockResolvedValue({ id: 'artifact-1', title: 'Execution report' })
    service.getFederatedEvidenceRecord.mockResolvedValue({ id: 'event-1', summary: 'Execution started' })

    const approvalResponse = await getApproval(
      new Request('http://localhost/api/v9/executions/approvals/approval-1?orgId=org-enabled', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'approval-1' }) },
    )
    const artifactResponse = await getArtifact(
      new Request('http://localhost/api/v9/executions/artifacts/artifact-1?orgId=org-enabled', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'artifact-1' }) },
    )
    const evidenceResponse = await getEvidence(
      new Request('http://localhost/api/v9/executions/evidence/event-1?orgId=org-enabled', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'event-1' }) },
    )

    expect(approvalResponse.status).toBe(200)
    expect(artifactResponse.status).toBe(200)
    expect(evidenceResponse.status).toBe(200)
    expect((await approvalResponse.json()).approval).toEqual({ id: 'approval-1', status: 'APPROVED' })
    expect((await artifactResponse.json()).artifact).toEqual({ id: 'artifact-1', title: 'Execution report' })
    expect((await evidenceResponse.json()).evidence).toEqual({ id: 'event-1', summary: 'Execution started' })
  })
})
