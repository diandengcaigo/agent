import { desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectApprovalRow } from '@/db/schema'
import { createProjectApproval } from '@/server/paac-approval-service'
import type {
  AutopilotActionCandidate,
  AutopilotApprovalGateItem,
  AutopilotApprovalGateSnapshot,
} from '@/shared/roadmap-domain-contracts'

import { getAutopilotActionGateSnapshot } from './autopilot-action-gate-service'

export class AutopilotApprovalGateServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'AUTOPILOT_APPROVAL_CANDIDATE_NOT_FOUND'
      | 'AUTOPILOT_APPROVAL_CANDIDATE_BLOCKED'
      | 'AUTOPILOT_APPROVAL_PROJECT_REQUIRED'
      | 'AUTOPILOT_APPROVAL_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'AutopilotApprovalGateServiceError'
  }
}

export interface CreateAutopilotApprovalInput {
  candidateId: string
  requestedBy: string
  reason?: string | null
}

export async function getAutopilotApprovalGateSnapshot(): Promise<AutopilotApprovalGateSnapshot> {
  const actionGate = await getAutopilotActionGateSnapshot()
  const approvalCandidates = actionGate.candidates.filter((candidate) => candidate.gateDecision === 'requires_human_approval')
  const projectIds = Array.from(new Set(approvalCandidates.map((candidate) => candidate.projectId).filter((id): id is string => id !== null)))

  const approvals = projectIds.length > 0
    ? await db.query.projectApprovals.findMany({
        where: inArray(schema.projectApprovals.projectId, projectIds),
        orderBy: [desc(schema.projectApprovals.createdAt)],
      })
    : []

  const items = approvalCandidates.map((candidate) => candidateToItem(candidate, approvals))

  return {
    generatedAt: Date.now(),
    summary: {
      candidates: items.length,
      alreadyRequested: items.filter((item) => item.approvalStatus === 'REQUESTED').length,
      creatable: items.filter((item) => item.canCreateApproval).length,
      blocked: items.filter((item) => !item.canCreateApproval && item.approvalStatus !== 'REQUESTED').length,
    },
    items,
  }
}

export async function createAutopilotApprovalRequest(
  input: CreateAutopilotApprovalInput,
): Promise<{ approval: ProjectApprovalRow; candidate: AutopilotActionCandidate; created: boolean }> {
  const candidateId = input.candidateId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!candidateId || !requestedBy) {
    throw new AutopilotApprovalGateServiceError(
      'candidateId and requestedBy are required',
      'AUTOPILOT_APPROVAL_INVALID_INPUT',
    )
  }

  const snapshot = await getAutopilotApprovalGateSnapshot()
  const item = snapshot.items.find((entry) => entry.candidate.id === candidateId)
  if (!item) {
    throw new AutopilotApprovalGateServiceError(
      `Autopilot approval candidate not found: ${candidateId}`,
      'AUTOPILOT_APPROVAL_CANDIDATE_NOT_FOUND',
    )
  }
  if (!item.candidate.projectId) {
    throw new AutopilotApprovalGateServiceError(
      'Autopilot approval candidate requires a project id',
      'AUTOPILOT_APPROVAL_PROJECT_REQUIRED',
    )
  }

  if (item.approvalId) {
    const approval = await db.query.projectApprovals.findFirst({ where: eq(schema.projectApprovals.id, item.approvalId) })
    if (!approval) {
      throw new AutopilotApprovalGateServiceError(
        `Autopilot approval disappeared: ${item.approvalId}`,
        'AUTOPILOT_APPROVAL_CANDIDATE_NOT_FOUND',
      )
    }
    return { approval, candidate: item.candidate, created: false }
  }

  if (!item.canCreateApproval) {
    throw new AutopilotApprovalGateServiceError(
      item.blockedReason ?? 'Autopilot approval candidate is blocked',
      'AUTOPILOT_APPROVAL_CANDIDATE_BLOCKED',
    )
  }

  const approval = await createProjectApproval({
    projectId: item.candidate.projectId,
    taskId: projectTaskIdFromIssueId(item.candidate.issueId),
    riskLevel: item.candidate.risk,
    request: {
      kind: 'autopilot_recovery_action',
      autopilotCandidateId: item.candidate.id,
      issueId: item.candidate.issueId,
      action: item.candidate.action,
      sideEffect: item.candidate.sideEffect,
      targetEndpoint: item.candidate.targetEndpoint,
      reason: input.reason?.trim() || item.candidate.reason,
      requestedBy,
      evidence: item.candidate.evidence,
      executionPolicy: 'approval_only_no_execution',
    },
  })

  return { approval, candidate: item.candidate, created: true }
}

function projectTaskIdFromIssueId(issueId: string): string | null {
  return issueId.startsWith('project-task:') ? issueId.split(':')[1] ?? null : null
}

function candidateToItem(
  candidate: AutopilotActionCandidate,
  approvals: ProjectApprovalRow[],
): AutopilotApprovalGateItem {
  const approval = approvals.find((row) => row.request.autopilotCandidateId === candidate.id) ?? null
  if (approval) {
    return {
      candidate,
      approvalId: approval.id,
      approvalStatus: approval.status,
      canCreateApproval: false,
      blockedReason: approval.status === 'REQUESTED' ? null : `Existing approval is ${approval.status}.`,
    }
  }

  if (!candidate.projectId) {
    return {
      candidate,
      approvalId: null,
      approvalStatus: null,
      canCreateApproval: false,
      blockedReason: 'Candidate is not linked to a project.',
    }
  }

  if (candidate.sideEffect !== 'project_recovery_write') {
    return {
      candidate,
      approvalId: null,
      approvalStatus: null,
      canCreateApproval: false,
      blockedReason: 'Only project recovery write candidates can create approvals in this slice.',
    }
  }

  return {
    candidate,
    approvalId: null,
    approvalStatus: null,
    canCreateApproval: true,
    blockedReason: null,
  }
}
