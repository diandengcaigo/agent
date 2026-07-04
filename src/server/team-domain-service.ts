import { getLeadershipSummary, type LeadershipSummary } from './leadership-service'
import { getStaffingReadiness, type StaffingReadiness } from './staffing-service'
import {
  getTeamCharter,
  getTeamCharterReadiness,
  type TeamCharterReadiness,
} from './team-charter-service'

export interface TeamDomainCapability {
  capability: string
  required: boolean
  ownerAgentId: string | null
  notes: string | null
  status: 'SATISFIED' | 'UNASSIGNED' | 'OPTIONAL'
}

export interface TeamDomainGateSummary {
  key: 'team-charter' | 'leadership' | 'staffing'
  title: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  nextStep: string
}

export interface TeamDomainSummary {
  projectId: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  nextStep: string
  startupStrategy: string[]
  teamCharter: {
    teamName: string
    mission: string
    outcomeContract: string
    ownerId: string
    authoritySummary: string
    exitCriteria: string[]
  } | null
  teamCharterReadiness: TeamCharterReadiness
  leadership: LeadershipSummary
  staffing: StaffingReadiness
  capabilityCoverage: TeamDomainCapability[]
  gates: TeamDomainGateSummary[]
}

export async function getTeamDomainSummary(projectId: string): Promise<TeamDomainSummary> {
  const [charterSnapshot, leadership, staffing] = await Promise.all([
    getTeamCharterReadiness(projectId),
    getLeadershipSummary(projectId),
    getStaffingReadiness(projectId),
  ])
  const teamCharter = charterSnapshot.teamCharter ?? (await getTeamCharter(projectId))
  const capabilityCoverage: TeamDomainCapability[] = (charterSnapshot.teamCharter?.capabilityCoverage ?? []).map((entry) => ({
    capability: entry.capability,
    required: entry.required !== false,
    ownerAgentId: entry.ownerAgentId ?? null,
    notes: entry.notes ?? null,
    status: entry.required === false
      ? 'OPTIONAL'
      : entry.ownerAgentId
        ? 'SATISFIED'
        : 'UNASSIGNED',
  }))

  const gates: TeamDomainGateSummary[] = [
    {
      key: 'team-charter',
      title: 'Team charter',
      status: charterSnapshot.readiness.status,
      reason: charterSnapshot.readiness.reason,
      blockers: charterSnapshot.readiness.blockers,
      nextStep: charterSnapshot.readiness.nextStep,
    },
    {
      key: 'leadership',
      title: 'Leadership',
      status: leadership.status,
      reason: leadership.reason,
      blockers: leadership.blockers,
      nextStep: leadership.nextStep,
    },
    {
      key: 'staffing',
      title: 'Staffing',
      status: staffing.status,
      reason: staffing.reason,
      blockers: staffing.blockers,
      nextStep: staffing.nextStep,
    },
  ]

  const blockers = gates.flatMap((gate) => gate.blockers)
  const startupStrategy = buildStartupStrategy(gates)
  return {
    projectId,
    status: blockers.length === 0 ? 'READY' : 'BLOCKED',
    reason: blockers[0] ?? null,
    blockers,
    nextStep: deriveNextStep(gates),
    startupStrategy,
    teamCharter: teamCharter
      ? {
          teamName: teamCharter.teamName,
          mission: teamCharter.mission,
          outcomeContract: teamCharter.outcomeContract,
          ownerId: teamCharter.ownerId,
          authoritySummary: teamCharter.authoritySummary,
          exitCriteria: teamCharter.exitCriteria,
        }
      : null,
    teamCharterReadiness: charterSnapshot.readiness,
    leadership,
    staffing,
    capabilityCoverage,
    gates,
  }
}

function deriveNextStep(gates: TeamDomainGateSummary[]): string {
  const charterGate = gates.find((gate) => gate.key === 'team-charter')
  const leadershipGate = gates.find((gate) => gate.key === 'leadership')
  const staffingGate = gates.find((gate) => gate.key === 'staffing')

  if (charterGate?.status === 'BLOCKED') {
    return charterGate.nextStep
  }
  if (leadershipGate?.status === 'BLOCKED') {
    return leadershipGate.nextStep
  }
  if (staffingGate?.status === 'BLOCKED') {
    return staffingGate.nextStep
  }
  return 'The team domain is launch-ready. Proceed with release coordination and acceptance execution.'
}

function buildStartupStrategy(gates: TeamDomainGateSummary[]): string[] {
  const orderedGates = ['team-charter', 'leadership', 'staffing'] as const
  const steps: string[] = []

  for (const key of orderedGates) {
    const gate = gates.find((item) => item.key === key)
    if (!gate) continue
    if (gate.status === 'BLOCKED') {
      steps.push(gate.nextStep)
    }
  }

  if (steps.length === 0) {
    steps.push('Confirm the team domain is stable, then proceed with release coordination and acceptance execution.')
  }

  return steps
}
