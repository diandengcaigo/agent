import { getAuthoritySummary } from './authority-service'
import { getDecisionLedgerReadiness } from './decision-ledger-service'
import { getProject } from './project-service'
import { getTeamCharter } from './team-charter-service'

export interface LeadershipSummary {
  projectId: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  nextStep: string
  teamCharter: {
    teamName: string
    ownerId: string
    authoritySummary: string
  } | null
  decisionLedger: {
    status: 'BLOCKED' | 'READY'
    reason: string | null
    totalEntries: number
    highRiskEntries: number
    missingEvidenceEntries: number
  }
  authority: Awaited<ReturnType<typeof getAuthoritySummary>>
}

export async function getLeadershipSummary(projectId: string): Promise<LeadershipSummary> {
  const project = await getProject(projectId)
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const [teamCharter, decisionLedger, authority] = await Promise.all([
    getTeamCharter(projectId),
    getDecisionLedgerReadiness(projectId),
    getAuthoritySummary(projectId),
  ])

  const blockers = [
    teamCharter ? null : 'Team charter is missing',
    decisionLedger.status === 'BLOCKED' ? decisionLedger.reason ?? 'Decision ledger is blocked' : null,
    authority.status === 'BLOCKED' ? authority.reason ?? 'Authority boundary is blocked' : null,
  ].filter((item): item is string => item !== null)

  return {
    projectId,
    status: blockers.length === 0 ? 'READY' : 'BLOCKED',
    reason: blockers[0] ?? null,
    blockers,
    nextStep: deriveLeadershipNextStep(blockers),
    teamCharter: teamCharter
      ? {
          teamName: teamCharter.teamName,
          ownerId: teamCharter.ownerId,
          authoritySummary: teamCharter.authoritySummary,
        }
      : null,
    decisionLedger,
    authority,
  }
}

function deriveLeadershipNextStep(blockers: string[]): string {
  if (blockers.length === 0) {
    return 'The leadership stack is launch-ready. Proceed with release coordination and acceptance execution.'
  }
  if (blockers.includes('Team charter is missing')) {
    return 'Create the team charter before delegating authority or recording escalation decisions.'
  }
  if (blockers.some((item) => item.startsWith('Decision ledger is empty'))) {
    return 'Record the initial decision ledger entries with evidence and rollback plans.'
  }
  if (blockers.some((item) => item.startsWith('High-risk decisions require evidence'))) {
    return 'Attach evidence to high-risk decisions and update the escalation record.'
  }
  if (blockers.some((item) => item === 'Authority boundary is not fully evidenced')) {
    return 'Resolve authority exceptions and evidence gaps before launch.'
  }
  return 'Resolve the listed leadership blockers before launch.'
}
