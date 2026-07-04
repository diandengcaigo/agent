import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getTeamDomainSummary: vi.fn(),
}))

vi.mock('@/server/team-domain-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/team-domain', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the combined team domain summary', async () => {
    service.getTeamDomainSummary.mockResolvedValue({
      projectId: 'prj_1',
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      blockers: ['Team charter is missing'],
      nextStep: 'Create a team charter before delegating authority or recording escalation decisions.',
      startupStrategy: ['Create a team charter before delegating authority or recording escalation decisions.'],
      teamCharter: null,
      teamCharterReadiness: {
        status: 'BLOCKED',
        reason: 'Team charter is missing',
        blockers: ['Team charter is missing'],
        missingCapabilities: [],
        totalRequiredCapabilities: 0,
        satisfiedRequiredCapabilities: 0,
        coverageSummary: {
          required: 0,
          satisfied: 0,
          optional: 0,
          unassigned: 0,
        },
        nextStep: 'Create a team charter, assign required capability owners, and define exit criteria before launch.',
      },
      leadership: {
        projectId: 'prj_1',
        status: 'BLOCKED',
        reason: 'Team charter is missing',
        blockers: ['Team charter is missing'],
        nextStep: 'Create the team charter before delegating authority or recording escalation decisions.',
        teamCharter: null,
        decisionLedger: {
          status: 'BLOCKED',
          reason: 'Decision ledger is empty',
          totalEntries: 0,
          highRiskEntries: 0,
          missingEvidenceEntries: 0,
        },
        authority: {
          projectId: 'prj_1',
          status: 'BLOCKED',
          reason: 'Team charter is missing',
          teamCharter: null,
          totalDecisions: 0,
          highRiskDecisions: 0,
          delegatedDecisions: 0,
          escalatedDecisions: 0,
          maxEscalationTier: 0,
          policy: [],
          authorityTiers: [],
          exceptions: [],
          domains: [],
        },
      },
      staffing: {
        status: 'BLOCKED',
        reason: 'Staffing model is empty',
        totalAssignments: 0,
        openAssignments: 0,
        staffedAssignments: 0,
        handedOffAssignments: 0,
        missingBackups: 0,
        missingHandoverSummaries: 0,
        missingDependencyContracts: 0,
        capacitySummary: {
          requested: 0,
          averageCapacityPercent: 0,
        },
        dependencySummary: {
          linkedAssignments: 0,
          missingContracts: 0,
        },
        handoverSummary: {
          documentedAssignments: 0,
          missingDocuments: 0,
        },
        blockers: ['Staffing model is empty'],
        nextStep: 'Assign roles, backups, and dependency contracts before execution.',
      },
      capabilityCoverage: [],
      gates: [],
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/team-domain'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      summary: {
        projectId: 'prj_1',
        status: 'BLOCKED',
      },
      snapshot: {
        projectId: 'prj_1',
        status: 'BLOCKED',
      },
    })
  })
})
