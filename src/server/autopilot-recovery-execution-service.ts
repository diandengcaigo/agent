import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectApprovalRow, ProjectRecoveryDecisionRow } from '@/db/schema'
import { executeApproval, getProjectApproval, PaacApprovalServiceError } from '@/server/paac-approval-service'
import {
  ProjectRecoveryServiceError,
  releaseExpiredProjectTaskLeases,
  requeueFailedProjectTasks,
} from '@/server/project-recovery-service'
import type {
  AutopilotRecoveryExecutionCandidate,
  AutopilotRecoveryExecutionResult,
  AutopilotRecoveryExecutionSnapshot,
  EvidenceRef,
} from '@/shared/roadmap-domain-contracts'

type ExecutableRecoveryAction = 'release_expired_leases' | 'requeue_failed_tasks'
type RecoveryExecutionAction = AutopilotRecoveryExecutionCandidate['action']

export class AutopilotRecoveryExecutionServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'AUTOPILOT_RECOVERY_APPROVAL_NOT_FOUND'
      | 'AUTOPILOT_RECOVERY_APPROVAL_NOT_EXECUTABLE'
      | 'AUTOPILOT_RECOVERY_VERSION_CONFLICT'
      | 'AUTOPILOT_RECOVERY_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'AutopilotRecoveryExecutionServiceError'
  }
}

export interface ExecuteAutopilotRecoveryApprovalInput {
  approvalId: string
  expectedVersion: number
  executedBy: string
  reason?: string | null
}

export async function getAutopilotRecoveryExecutionSnapshot(): Promise<AutopilotRecoveryExecutionSnapshot> {
  const approvals = await db.query.projectApprovals.findMany({
    orderBy: [desc(schema.projectApprovals.createdAt)],
  })
  const candidates = approvals
    .filter(isAutopilotRecoveryApproval)
    .map(approvalToCandidate)

  return {
    generatedAt: Date.now(),
    summary: {
      approvals: candidates.length,
      executable: candidates.filter((candidate) => candidate.canExecute).length,
      blocked: candidates.filter((candidate) => !candidate.canExecute && candidate.approvalStatus !== 'EXECUTED').length,
      alreadyExecuted: candidates.filter((candidate) => candidate.approvalStatus === 'EXECUTED').length,
    },
    candidates,
  }
}

export async function executeAutopilotRecoveryApproval(
  input: ExecuteAutopilotRecoveryApprovalInput,
): Promise<AutopilotRecoveryExecutionResult> {
  const approvalId = input.approvalId.trim()
  const executedBy = input.executedBy.trim()
  if (!approvalId || !executedBy || !Number.isInteger(input.expectedVersion)) {
    throw new AutopilotRecoveryExecutionServiceError(
      'approvalId, expectedVersion, and executedBy are required',
      'AUTOPILOT_RECOVERY_INVALID_INPUT',
    )
  }

  const approval = await getProjectApproval(approvalId)
  if (!approval) {
    throw new AutopilotRecoveryExecutionServiceError(
      `Autopilot recovery approval not found: ${approvalId}`,
      'AUTOPILOT_RECOVERY_APPROVAL_NOT_FOUND',
    )
  }

  const candidate = approvalToCandidate(approval)
  if (!candidate.canExecute) {
    throw new AutopilotRecoveryExecutionServiceError(
      candidate.blockedReason ?? 'Autopilot recovery approval is not executable',
      'AUTOPILOT_RECOVERY_APPROVAL_NOT_EXECUTABLE',
    )
  }
  if (input.expectedVersion !== approval.version) {
    throw new AutopilotRecoveryExecutionServiceError(
      'AUTOPILOT_RECOVERY_VERSION_CONFLICT',
      'AUTOPILOT_RECOVERY_VERSION_CONFLICT',
    )
  }

  const action = candidate.action as ExecutableRecoveryAction
  const result = action === 'release_expired_leases'
    ? await releaseExpiredProjectTaskLeases({
        projectId: approval.projectId,
        actorId: executedBy,
        reason: recoveryReason({ approval, action, explicitReason: input.reason }),
      })
    : await requeueFailedProjectTasks({
        projectId: approval.projectId,
        actorId: executedBy,
        reason: recoveryReason({ approval, action, explicitReason: input.reason }),
      })

  try {
    const executed = await executeApproval(approval.id, {
      expectedVersion: approval.version,
      executedBy,
    })

    return {
      candidate,
      approval: {
        id: executed.id,
        status: 'EXECUTED',
        version: executed.version,
      },
      decision: {
        id: result.decision.id,
        action,
        status: result.decision.status,
      },
      affectedTaskIds: affectedTaskIds(action, result),
    }
  } catch (err) {
    if (err instanceof PaacApprovalServiceError && err.code === 'PAAC_APPROVAL_VERSION_CONFLICT') {
      throw new AutopilotRecoveryExecutionServiceError(
        'AUTOPILOT_RECOVERY_VERSION_CONFLICT',
        'AUTOPILOT_RECOVERY_VERSION_CONFLICT',
      )
    }
    throw err
  }
}

function isAutopilotRecoveryApproval(approval: ProjectApprovalRow): boolean {
  return approval.request.kind === 'autopilot_recovery_action'
}

function approvalToCandidate(approval: ProjectApprovalRow): AutopilotRecoveryExecutionCandidate {
  const action = normalizeAction(approval.request.action)
  const sideEffect = typeof approval.request.sideEffect === 'string' ? approval.request.sideEffect : null
  const targetEndpoint = typeof approval.request.targetEndpoint === 'string' ? approval.request.targetEndpoint : null
  const reason = typeof approval.request.reason === 'string' && approval.request.reason.trim()
    ? approval.request.reason.trim()
    : `Execute approved Autopilot recovery action ${action}.`
  const evidence = Array.isArray(approval.request.evidence)
    ? approval.request.evidence.filter(isEvidenceRef)
    : []

  const blockedReason = candidateBlockedReason({ approval, action, sideEffect })

  return {
    approvalId: approval.id,
    projectId: approval.projectId,
    taskId: approval.taskId,
    approvalStatus: approval.status,
    approvalVersion: approval.version,
    action,
    risk: approval.riskLevel,
    canExecute: blockedReason === null,
    blockedReason,
    reason,
    evidence,
    createdAt: approval.createdAt,
    targetEndpoint,
  }
}

function candidateBlockedReason(input: {
  approval: ProjectApprovalRow
  action: RecoveryExecutionAction
  sideEffect: string | null
}): string | null {
  if (input.approval.status === 'EXECUTED') return 'Approval has already been executed.'
  if (input.approval.status !== 'APPROVED') return `Approval is ${input.approval.status}, not APPROVED.`
  if (input.approval.request.kind !== 'autopilot_recovery_action') return 'Approval is not an Autopilot recovery action.'
  if (input.sideEffect !== 'project_recovery_write') return 'Approval does not target project recovery writes.'
  if (!isExecutableRecoveryAction(input.action)) return `Recovery action ${input.action} is not executable in this slice.`
  return null
}

function normalizeAction(action: unknown): RecoveryExecutionAction {
  if (
    action === 'release_expired_leases'
    || action === 'requeue_failed_tasks'
    || action === 'retry_run'
    || action === 'collect_evidence'
    || action === 'manual_review'
  ) {
    return action
  }
  return 'unsupported'
}

function isExecutableRecoveryAction(action: RecoveryExecutionAction): action is ExecutableRecoveryAction {
  return action === 'release_expired_leases' || action === 'requeue_failed_tasks'
}

function recoveryReason(input: {
  approval: ProjectApprovalRow
  action: ExecutableRecoveryAction
  explicitReason?: string | null
}): string {
  return input.explicitReason?.trim()
    || `Autopilot approved recovery ${input.action} via approval ${input.approval.id}.`
}

function affectedTaskIds(
  action: ExecutableRecoveryAction,
  result:
    | { releasedTaskIds: string[]; decision: ProjectRecoveryDecisionRow }
    | { requeuedTaskIds: string[]; decision: ProjectRecoveryDecisionRow },
): string[] {
  return action === 'release_expired_leases'
    ? 'releasedTaskIds' in result ? result.releasedTaskIds : []
    : 'requeuedTaskIds' in result ? result.requeuedTaskIds : []
}

function isEvidenceRef(value: unknown): value is EvidenceRef {
  if (!value || typeof value !== 'object') return false
  const ref = value as Partial<EvidenceRef>
  return typeof ref.kind === 'string' && typeof ref.id === 'string'
}

export function mapAutopilotRecoveryExecutionError(err: unknown): {
  code: AutopilotRecoveryExecutionServiceError['code'] | ProjectRecoveryServiceError['code'] | null
  message: string
} {
  if (err instanceof AutopilotRecoveryExecutionServiceError || err instanceof ProjectRecoveryServiceError) {
    return { code: err.code, message: err.message }
  }
  return { code: null, message: err instanceof Error ? err.message : String(err) }
}
