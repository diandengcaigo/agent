import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createDecisionLedgerEntry: vi.fn(),
  getDecisionLedgerReadiness: vi.fn(),
  listDecisionLedgerEntries: vi.fn(),
  updateDecisionLedgerEntry: vi.fn(),
}))

vi.mock('@/server/decision-ledger-service', () => service)

import { GET, PATCH, POST } from './route'

function jsonRequest(body: unknown, method: 'POST') {
  return new Request('http://localhost/api/projects/prj_1/decision-ledger', {
    method,
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

function patchRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/decision-ledger', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/decision-ledger', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns entries and readiness', async () => {
    service.listDecisionLedgerEntries.mockResolvedValue([])
    service.getDecisionLedgerReadiness.mockResolvedValue({
      status: 'BLOCKED',
      reason: 'Decision ledger is empty',
      totalEntries: 0,
      highRiskEntries: 0,
      missingEvidenceEntries: 0,
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/decision-ledger'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      entries: [],
      readiness: { status: 'BLOCKED' },
    })
  })

  it('creates a decision ledger entry', async () => {
    service.createDecisionLedgerEntry.mockResolvedValue({ id: 'dcl_1', projectId: 'prj_1', title: 'Release scope approval' })

    const response = await POST(
      jsonRequest(
        {
          title: 'Release scope approval',
          category: 'release',
          authorityBoundary: 'Owner can approve release sequencing within the sprint scope',
          ownerId: 'owner-1',
          riskLevel: 'medium',
          rollbackPlan: 'Revert the release flag and reopen the previous release candidate',
          evidence: ['Approval from project owner'],
          escalationTier: 2,
          decisionStatus: 'APPROVED',
        },
        'POST',
      ),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createDecisionLedgerEntry).toHaveBeenCalledWith('prj_1', expect.objectContaining({
      title: 'Release scope approval',
      riskLevel: 'medium',
    }))
  })

  it('updates a decision ledger entry', async () => {
    service.updateDecisionLedgerEntry.mockResolvedValue({
      id: 'dcl_1',
      projectId: 'prj_1',
      title: 'Release scope approval',
      version: 2,
      decisionStatus: 'ESCALATED',
    })

    const response = await PATCH(
      patchRequest({
        id: 'dcl_1',
        expectedVersion: 1,
        decisionStatus: 'ESCALATED',
        decisionReason: 'Needs exec review',
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.updateDecisionLedgerEntry).toHaveBeenCalledWith(
      'dcl_1',
      expect.objectContaining({
        expectedVersion: 1,
        decisionStatus: 'ESCALATED',
      }),
      'prj_1',
    )
  })
})
