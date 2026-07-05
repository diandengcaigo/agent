import { beforeEach, describe, expect, it, vi } from 'vitest'

const teamCharterService = vi.hoisted(() => ({
  getTeamCharter: vi.fn(),
  getTeamCharterReadiness: vi.fn(),
}))

const leadershipService = vi.hoisted(() => ({
  getLeadershipSummary: vi.fn(),
}))

const staffingService = vi.hoisted(() => ({
  getStaffingReadiness: vi.fn(),
}))

vi.mock('@/server/team-charter-service', () => teamCharterService)
vi.mock('@/server/leadership-service', () => leadershipService)
vi.mock('@/server/staffing-service', () => staffingService)

import { getTeamDomainSummary } from './team-domain-service'

describe('team-domain-service', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('combines charter, leadership, and staffing into a single readiness snapshot', async () => {
    teamCharterService.getTeamCharterReadiness.mockResolvedValue({
      teamCharter: {
        teamName: 'Core',
        mission: 'Ship the product',
        outcomeContract: 'Deliver a production-ready slice',
        ownerId: 'lead_1',
        authoritySummary: 'Can decide release scope',
        exitCriteria: ['Acceptance green'],
        capabilityCoverage: [
          { capability: 'planning', required: true, ownerAgentId: 'ag_pm', notes: null },
        ],
        readinessStatus: 'READY',
        readinessReason: null,
        projectId: 'prj_1',
        id: 'tc_1',
        version: 1,
        createdAt: 1,
        updatedAt: 1,
      },
      readiness: {
        status: 'READY',
        reason: null,
        blockers: [],
        missingCapabilities: [],
        totalRequiredCapabilities: 1,
        satisfiedRequiredCapabilities: 1,
        coverageSummary: {
          required: 1,
          satisfied: 1,
          optional: 0,
          unassigned: 0,
        },
        nextStep: 'The team charter is launch-ready. Proceed with release coordination and acceptance execution.',
      },
    })
    teamCharterService.getTeamCharter.mockResolvedValue({
      teamName: 'Core',
      mission: 'Ship the product',
      outcomeContract: 'Deliver a production-ready slice',
      ownerId: 'lead_1',
      authoritySummary: 'Can decide release scope',
      exitCriteria: ['Acceptance green'],
      capabilityCoverage: [
        { capability: 'planning', required: true, ownerAgentId: 'ag_pm', notes: null },
      ],
      readinessStatus: 'READY',
      readinessReason: null,
      projectId: 'prj_1',
      id: 'tc_1',
      version: 1,
      createdAt: 1,
      updatedAt: 1,
    })
    leadershipService.getLeadershipSummary.mockResolvedValue({
      projectId: 'prj_1',
      status: 'READY',
      reason: null,
      blockers: [],
      nextStep: 'The leadership stack is launch-ready. Proceed with release coordination and acceptance execution.',
      teamCharter: { teamName: 'Core', ownerId: 'lead_1', authoritySummary: 'Can decide release scope' },
      decisionLedger: {
        status: 'READY',
        reason: null,
        totalEntries: 2,
        highRiskEntries: 0,
        missingEvidenceEntries: 0,
      },
      authority: {
        projectId: 'prj_1',
        status: 'READY',
        reason: null,
        teamCharter: { authoritySummary: 'Can decide release scope', ownerId: 'lead_1', teamName: 'Core' },
        totalDecisions: 2,
        highRiskDecisions: 0,
        delegatedDecisions: 0,
        escalatedDecisions: 0,
        maxEscalationTier: 1,
        policy: [],
        authorityTiers: [],
        exceptions: [],
        domains: [],
      },
    })
    staffingService.getStaffingReadiness.mockResolvedValue({
      status: 'READY',
      reason: null,
      totalAssignments: 1,
      openAssignments: 0,
      staffedAssignments: 1,
      handedOffAssignments: 0,
      missingBackups: 0,
      missingHandoverSummaries: 0,
      missingDependencyContracts: 0,
      capacitySummary: {
        requested: 100,
        averageCapacityPercent: 100,
      },
      dependencySummary: {
        linkedAssignments: 0,
        missingContracts: 0,
      },
      handoverSummary: {
        documentedAssignments: 1,
        missingDocuments: 0,
      },
      blockers: [],
      nextStep: 'Staffing is launch-ready. Keep backups and handover documentation current as work moves.',
    })

    const summary = await getTeamDomainSummary('prj_1')

    expect(summary.status).toBe('READY')
    expect(summary.teamCharter?.outcomeContract).toContain('production-ready')
    expect(summary.startupStrategy).toHaveLength(1)
    expect(summary.gates).toHaveLength(3)
    expect(summary.capabilityCoverage).toHaveLength(1)
  })
})
