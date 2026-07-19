import type {
  AutopilotActionCandidate,
  AutopilotActionGateSnapshot,
  AutopilotTriageIssue,
  AutopilotTriageSnapshot,
} from '@/shared/roadmap-domain-contracts'

import { getAutopilotTriageSnapshot } from './autopilot-triage-service'

export async function getAutopilotActionGateSnapshot(
  triageInput?: AutopilotTriageSnapshot,
): Promise<AutopilotActionGateSnapshot> {
  const triage = triageInput ?? await getAutopilotTriageSnapshot()
  const candidates = triage.issues.map(issueToCandidate)

  return {
    generatedAt: Date.now(),
    summary: {
      candidates: candidates.length,
      dryRunOnly: candidates.filter((candidate) => candidate.gateDecision === 'dry_run_only').length,
      requiresApproval: candidates.filter((candidate) => candidate.gateDecision === 'requires_human_approval').length,
      blocked: candidates.filter((candidate) => candidate.gateDecision === 'blocked').length,
    },
    candidates,
  }
}

function issueToCandidate(issue: AutopilotTriageIssue): AutopilotActionCandidate {
  if (issue.strategy === 'release_lease') {
    if (!issue.projectId) return blockedCandidate(issue, 'Release lease requires a project-scoped recovery endpoint.')
    return {
      id: `action:${issue.id}:release-expired-leases`,
      issueId: issue.id,
      projectId: issue.projectId,
      action: 'release_expired_leases',
      risk: issue.risk,
      gateDecision: 'requires_human_approval',
      reason: 'Lease release changes project task execution state and must be approved by an operator.',
      targetEndpoint: `/api/projects/${issue.projectId}/recovery`,
      sideEffect: 'project_recovery_write',
      evidence: issue.evidence,
      nextStep: 'Open the project recovery center, review evidence, then submit release-expired-leases manually.',
    }
  }

  if (issue.strategy === 'requeue_task') {
    if (!issue.projectId) return blockedCandidate(issue, 'Requeue requires a project-scoped recovery endpoint.')
    return {
      id: `action:${issue.id}:requeue-failed-tasks`,
      issueId: issue.id,
      projectId: issue.projectId,
      action: 'requeue_failed_tasks',
      risk: issue.risk,
      gateDecision: 'requires_human_approval',
      reason: 'Requeue changes task state and can repeat expensive or unsafe work, so Autopilot only prepares the gate.',
      targetEndpoint: `/api/projects/${issue.projectId}/recovery`,
      sideEffect: 'project_recovery_write',
      evidence: issue.evidence,
      nextStep: 'Open the project recovery center, review failure evidence, then submit requeue-failed-tasks manually.',
    }
  }

  if (issue.strategy === 'collect_evidence') {
    return {
      id: `action:${issue.id}:collect-evidence`,
      issueId: issue.id,
      projectId: issue.projectId,
      action: 'collect_evidence',
      risk: issue.risk,
      gateDecision: 'dry_run_only',
      reason: 'Collecting evidence is represented as operator guidance; no runtime side effect is available in this slice.',
      targetEndpoint: issue.projectId ? `/projects/${issue.projectId}/audit` : null,
      sideEffect: 'none',
      evidence: issue.evidence,
      nextStep: 'Inspect linked events, tool receipts, or audit entries before choosing a recovery action.',
    }
  }

  if (issue.strategy === 'retry_run') {
    return {
      id: `action:${issue.id}:retry-run`,
      issueId: issue.id,
      projectId: issue.projectId,
      action: 'retry_run',
      risk: issue.risk,
      gateDecision: 'blocked',
      reason: 'Run retry is not wired to an idempotent retry endpoint yet.',
      targetEndpoint: null,
      sideEffect: 'run_retry',
      evidence: issue.evidence,
      nextStep: 'Create a follow-up gated change for idempotent run retry before enabling this action.',
    }
  }

  return blockedCandidate(issue, 'Manual review is required before Autopilot may propose an executable action.')
}

function blockedCandidate(issue: AutopilotTriageIssue, reason: string): AutopilotActionCandidate {
  return {
    id: `action:${issue.id}:manual-review`,
    issueId: issue.id,
    projectId: issue.projectId,
    action: 'manual_review',
    risk: issue.risk,
    gateDecision: 'blocked',
    reason,
    targetEndpoint: null,
    sideEffect: 'none',
    evidence: issue.evidence,
    nextStep: 'Escalate to an operator and keep Autopilot read-only for this issue.',
  }
}
