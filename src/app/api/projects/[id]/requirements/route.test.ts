import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getProject: vi.fn(),
  getProjectReadiness: vi.fn(),
  getTeamCharterReadiness: vi.fn(),
  getWorkIntakeReadiness: vi.fn(),
  getTeamDomainSummary: vi.fn(),
  getLeadershipSummary: vi.fn(),
  getAuthoritySummary: vi.fn(),
  getEvidenceAcquisitionPlan: vi.fn(),
}))

vi.mock('@/server/project-service', () => service)
vi.mock('@/server/readiness-service', () => service)
vi.mock('@/server/team-charter-service', () => service)
vi.mock('@/server/work-intake-service', () => service)
vi.mock('@/server/team-domain-service', () => service)
vi.mock('@/server/leadership-service', () => service)
vi.mock('@/server/authority-service', () => service)
vi.mock('@/server/evidence-planner-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/requirements', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the aggregated requirements snapshot', async () => {
    service.getProject.mockResolvedValue({
      id: 'prj_1',
      name: 'Requirements project',
      goal: 'Ship the gate summary',
      version: 1,
    })
    service.getProjectReadiness.mockResolvedValue({
      projectId: 'prj_1',
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      teamCharter: null,
      capabilityCoverage: [],
      coverageSummary: { required: 0, satisfied: 0, optional: 0, unassigned: 0 },
      requiredCapabilities: 0,
      satisfiedRequiredCapabilities: 0,
      missingCapabilities: [],
      blockers: ['Team charter is missing'],
      nextStep: 'Create a team charter before execution.',
    })
    service.getTeamCharterReadiness.mockResolvedValue({
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      blockers: ['Team charter is missing'],
      missingCapabilities: [],
      totalRequiredCapabilities: 0,
      satisfiedRequiredCapabilities: 0,
      coverageSummary: { required: 0, satisfied: 0, optional: 0, unassigned: 0 },
      nextStep: 'Create a team charter before execution.',
    })
    service.getWorkIntakeReadiness.mockResolvedValue({
      status: 'BLOCKED',
      reason: 'No work intake items',
      totalItems: 0,
      openItems: 0,
      highestPriority: null,
      cadence: null,
      prioritySummary: { P0: 0, P1: 0, P2: 0, P3: 0 },
      sourceTypeSummary: { idea: 0, user: 0, issue: 0, ops: 0, approval: 0 },
      statusSummary: { NEW: 0, ACCEPTED: 0, DEFERRED: 0, CONVERTED: 0 },
      blockers: ['No work intake items'],
      nextStep: 'Seed work intake items before launch.',
    })
    service.getTeamDomainSummary.mockResolvedValue({
      projectId: 'prj_1',
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      blockers: ['Team charter is missing'],
      nextStep: 'Create a team charter before execution.',
      startupStrategy: ['Create a team charter before execution.'],
      teamCharter: null,
      teamCharterReadiness: {
        status: 'BLOCKED',
        reason: 'Team charter is missing',
        blockers: ['Team charter is missing'],
        missingCapabilities: [],
        totalRequiredCapabilities: 0,
        satisfiedRequiredCapabilities: 0,
        coverageSummary: { required: 0, satisfied: 0, optional: 0, unassigned: 0 },
        nextStep: 'Create a team charter before execution.',
      },
      leadership: {
        projectId: 'prj_1',
        status: 'BLOCKED',
        reason: 'Team charter is missing',
        blockers: ['Team charter is missing'],
        nextStep: 'Create a team charter before execution.',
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
        capacitySummary: { requested: 0, averageCapacityPercent: 0 },
        dependencySummary: { linkedAssignments: 0, missingContracts: 0 },
        handoverSummary: { documentedAssignments: 0, missingDocuments: 0 },
        blockers: ['Staffing model is empty'],
        nextStep: 'Assign roles before execution.',
      },
      capabilityCoverage: [],
      gates: [],
    })
    service.getLeadershipSummary.mockResolvedValue({
      projectId: 'prj_1',
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      blockers: ['Team charter is missing'],
      nextStep: 'Create a team charter before execution.',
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
    })
    service.getAuthoritySummary.mockResolvedValue({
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
    })
    service.getEvidenceAcquisitionPlan.mockResolvedValue({
      project: {
        id: 'prj_1',
        name: 'Requirements project',
        goal: 'Ship the gate summary',
        version: 1,
      },
      actions: [],
      summary: {
        totalActions: 0,
        highPriority: 0,
        mediumPriority: 0,
        lowPriority: 0,
        expectedInformationGain: 0,
        focusAreas: [],
        plannerState: 'idle',
      },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/requirements'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      project: { id: 'prj_1', name: 'Requirements project' },
      readiness: { status: 'BLOCKED' },
      teamCharterReadiness: { status: 'BLOCKED' },
      workIntakeReadiness: { status: 'BLOCKED' },
      snapshot: {
        project: { id: 'prj_1', name: 'Requirements project' },
        evidencePlan: { summary: { plannerState: 'idle' } },
      },
    })
  })
})
