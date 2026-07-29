import { and, asc, desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type {
  ProjectApprovalRow,
  AgentRunRow,
  ProjectCheckpointRow,
  ConversationRow,
  MessageRow,
  WorkspaceRow,
  ProjectEventOutboxRow,
  ProjectEventRow,
  ProjectRow,
  ProjectRecoveryDecisionRow,
  ProjectTaskDependencyRow,
  ProjectTaskRow,
  WorkerLeaseRow,
} from '@/db/schema'
import { createProjectApproval } from '@/server/paac-approval-service'
import { newProjectEventId, newProjectEventOutboxId, newProjectRecoveryDecisionId } from '@/server/ids'
import { appendProjectEvent } from '@/server/paac-event-service'
import {
  getProjectRecoverySnapshot,
  listProjectRecoveryCheckpoints,
  type ProjectRecoverySnapshot,
} from '@/server/project-recovery-service'
import type {
  CheckpointReplayApprovalRecord,
  CheckpointReplayDryRun,
  CheckpointReplayExecutionCandidate,
  CheckpointReplayPreviewResult,
  CheckpointReplayResumeApprovalRecord,
  CheckpointReplayResumeExecutionGate,
  CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord,
  CheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationResult,
  CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterResult,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationResult,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterResult,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResult,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationResult,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationResult,
  CheckpointResumeCheckpointRestoreResult,
  CheckpointResumeCheckpointRestorePostAdapterVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeReadiness,
  CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan,
  CheckpointResumeCheckpointRestoreRuntimeResumeDryRun,
  CheckpointResumeCheckpointRestoreRuntimeResumeMutationResult,
  CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification,
  CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate,
  CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun,
  CheckpointResumeAdapterSpike,
  CheckpointResumeDecisionSchemaGate,
  CheckpointResumeExecutionDryRun,
  CheckpointResumeMutationResult,
  CheckpointResumePostMutationVerification,
  CheckpointResumeRestoreReadiness,
  CheckpointResumeCheckpointRestoreAdapterGate,
  CheckpointResumeRestoreExecutionPlan,
  CheckpointResumeRestoreMutationDryRun,
  CheckpointResumeRestorePostMutationVerification,
  CheckpointResumeRestoreMutationResult,
  CheckpointResumeWritePlan,
  GraphDraftRecord,
  GraphDraftReviewRecord,
  GraphRunEdge,
  GraphRunNode,
  GraphRunProjection,
  GraphRuntimeGateSnapshot,
  RuntimePlanCompileResult,
} from '@/shared/roadmap-domain-contracts'
import {
  CheckpointReplayApprovalRecordSchema,
  CheckpointReplayDryRunSchema,
  CheckpointReplayExecutionCandidateSchema,
  CheckpointReplayPreviewResultSchema,
  CheckpointReplayResumeApprovalRecordSchema,
  CheckpointReplayResumeExecutionGateSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecordSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGateSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecordSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRunSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGateSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecordSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRunSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationResultSchema,
  CheckpointResumeCheckpointRestoreResultSchema,
  CheckpointResumeCheckpointRestorePostAdapterVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeReadinessSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeDryRunSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeMutationResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGateSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRunSchema,
  CheckpointResumeAdapterSpikeSchema,
  CheckpointResumeDecisionSchemaGateSchema,
  CheckpointResumeExecutionDryRunSchema,
  CheckpointResumeMutationResultSchema,
  CheckpointResumePostMutationVerificationSchema,
  CheckpointResumeRestoreReadinessSchema,
  CheckpointResumeCheckpointRestoreAdapterGateSchema,
  CheckpointResumeRestoreExecutionPlanSchema,
  CheckpointResumeRestoreMutationDryRunSchema,
  CheckpointResumeRestorePostMutationVerificationSchema,
  CheckpointResumeRestoreMutationResultSchema,
  CheckpointResumeWritePlanSchema,
  GraphDraftRecordSchema,
  GraphDraftReviewRecordSchema,
  GraphRuntimeGateSnapshotSchema,
  RuntimePlanCompileResultSchema,
} from '@/shared/roadmap-domain-contracts'

const MAX_PROJECTS = 10
const GRAPH_DRAFT_SAVED_EVENT = 'graph.draft.saved'
const GRAPH_DRAFT_REVIEW_REQUESTED_EVENT = 'graph.draft.review_requested'
const GRAPH_DRAFT_REVIEW_KIND = 'graph_draft_review'
const CHECKPOINT_REPLAY_APPROVAL_KIND = 'checkpoint_replay_approval'
const CHECKPOINT_REPLAY_RESUME_APPROVAL_KIND = 'checkpoint_replay_resume_approval'
const CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_APPROVAL_KIND = 'checkpoint_restore_runtime_resume_dispatch_approval'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_APPROVAL_KIND =
  'checkpoint_restore_runtime_runner_lifecycle_recovery_approval'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_APPROVAL_KIND =
  'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_approval'
const CHECKPOINT_RESUME_EXECUTED_EVENT = 'checkpoint.resume.executed'
const CHECKPOINT_RESUME_RESTORE_INTENT_RECORDED_EVENT = 'checkpoint.resume.restore.intent_recorded'
const CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT = 'checkpoint.resume.checkpoint_restore.applied'
const CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT = 'checkpoint.restore.runtime_resume.planned'
const CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT = 'checkpoint.restore.runtime_resume.dispatch_requested'
const CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT = 'checkpoint.restore.runtime_resume.runner_dispatch_requested'
const CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT = 'checkpoint.restore.runtime_resume.runner_execution_started'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT =
  'checkpoint.restore.runtime_runner.lifecycle_recovery.requested'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT =
  'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_requested'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT =
  'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT =
  'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_outcome_requested'
const RECOVERY_DECISION_ACTIONS = ['create_checkpoint', 'release_expired_leases', 'requeue_failed_tasks', 'checkpoint_resume'] as const

export class GraphRuntimeGateServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'GRAPH_RUNTIME_PROJECT_NOT_FOUND'
      | 'GRAPH_RUNTIME_DRAFT_NOT_FOUND'
      | 'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND'
      | 'GRAPH_RUNTIME_REVIEW_NOT_APPROVED'
      | 'GRAPH_RUNTIME_REPLAY_PREVIEW_BLOCKED'
      | 'GRAPH_RUNTIME_REPLAY_DRY_RUN_BLOCKED'
      | 'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RESUME_MUTATION_VERSION_CONFLICT'
      | 'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RESTORE_MUTATION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_CHECKPOINT_RESTORE_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_CHECKPOINT_RESTORE_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_DRY_RUN_BLOCKED'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_PLAN_BLOCKED'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_EXECUTION_PLAN_BLOCKED'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_PLAN_BLOCKED'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_NOT_EXECUTABLE'
      | 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_IDEMPOTENCY_CONFLICT'
      | 'GRAPH_RUNTIME_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'GraphRuntimeGateServiceError'
  }
}

export interface SaveGraphDraftInput {
  projectId: string
  savedBy: string
  reason?: string | null
  idempotencyKey?: string | null
}

export interface RequestGraphDraftReviewInput {
  projectId: string
  requestedBy: string
  sourceEventId?: string | null
  reason?: string | null
  idempotencyKey?: string | null
}

export interface CompileRuntimePlanInput {
  projectId: string
  approvalId?: string | null
}

export interface PreviewCheckpointReplayInput {
  projectId: string
  checkpointId?: string | null
}

export interface RequestCheckpointReplayApprovalInput {
  projectId: string
  requestedBy: string
  checkpointId?: string | null
  reason?: string | null
}

export interface GetCheckpointReplayExecutionCandidateInput {
  projectId: string
  approvalId?: string | null
}

export interface PreviewCheckpointReplayDryRunInput {
  projectId: string
  approvalId?: string | null
}

export interface RequestCheckpointReplayResumeApprovalInput {
  projectId: string
  requestedBy: string
  approvalId?: string | null
  reason?: string | null
}

export interface GetCheckpointReplayResumeExecutionGateInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeAdapterSpikeInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeDecisionSchemaGateInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeWritePlanInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeExecutionDryRunInput {
  projectId: string
  approvalId?: string | null
}

export interface ExecuteCheckpointResumeMutationInput {
  projectId: string
  approvalId?: string | null
  expectedVersion: number
  executedBy: string
  reason?: string | null
}

export interface GetCheckpointResumePostMutationVerificationInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeRestoreReadinessInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeRestoreExecutionPlanInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeRestoreMutationDryRunInput {
  projectId: string
  approvalId?: string | null
}

export interface ExecuteCheckpointResumeRestoreMutationInput {
  projectId: string
  approvalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  reason?: string | null
}

export interface GetCheckpointResumeRestorePostMutationVerificationInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreAdapterGateInput {
  projectId: string
  approvalId?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreInput {
  projectId: string
  approvalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  reason?: string | null
}

export interface GetCheckpointResumeCheckpointRestorePostAdapterVerificationInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeReadinessInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlanInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeDryRunInput {
  projectId: string
  approvalId?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeMutationInput {
  projectId: string
  approvalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  reason?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerificationInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGateInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRunInput {
  projectId: string
  approvalId?: string | null
}

export interface RequestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalInput {
  projectId: string
  requestedBy: string
  approvalId?: string | null
  reason?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationInput {
  projectId: string
  dispatchApprovalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  reason?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerificationInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGateInput {
  projectId: string
  approvalId?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationInput {
  projectId: string
  approvalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  confirmRunnerDispatch: true
  reason?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterInput {
  projectId: string
  approvalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  confirmRunnerExecution: true
  reason?: string | null
  runnerExecutor?: (args: {
    agentId: string
    conversationId: string
    triggerMessageId: string
    overridePrompt: string
  }) => Promise<{ runId: string }> | { runId: string }
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerificationInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerificationInput {
  projectId: string
  approvalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanInput {
  projectId: string
  approvalId?: string | null
}

export interface RequestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalInput {
  projectId: string
  requestedBy: string
  approvalId?: string | null
  reason?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlanInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRunInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerificationInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlanInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRunInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerificationInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGateInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface RequestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalInput {
  projectId: string
  recoveryApprovalId?: string | null
  requestedBy: string
  reason?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerificationInput {
  projectId: string
  recoveryApprovalId?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterInput {
  projectId: string
  recoveryApprovalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  confirmRetryOutcomeMutation: true
  reason?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterInput {
  projectId: string
  recoveryApprovalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  confirmRetryExecution: true
  reason?: string | null
  runnerExecutor?: (args: {
    agentId: string
    conversationId: string
    triggerMessageId: string
    overridePrompt: string
  }) => Promise<{ runId: string }> | { runId: string }
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationInput {
  projectId: string
  recoveryApprovalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  confirmRetryIntent: true
  reason?: string | null
}

export interface ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationInput {
  projectId: string
  recoveryApprovalId?: string | null
  expectedIdempotencyKey: string
  executedBy: string
  confirmRecoveryIntent: true
  reason?: string | null
}

export async function getGraphRuntimeGateSnapshot(): Promise<GraphRuntimeGateSnapshot> {
  const projects = await db.query.projects.findMany({
    orderBy: [desc(schema.projects.updatedAt)],
    limit: MAX_PROJECTS,
  })
  const projectIds = projects.map((project) => project.id)

  if (projectIds.length === 0) {
    return GraphRuntimeGateSnapshotSchema.parse(emptySnapshot())
  }

  const [tasks, approvals, checkpoints, projectEvents, projectOutbox, recoveryDecisions] = await Promise.all([
    db.query.projectTasks.findMany({
      where: inArray(schema.projectTasks.projectId, projectIds),
      orderBy: [desc(schema.projectTasks.updatedAt)],
    }),
    db.query.projectApprovals.findMany({
      where: inArray(schema.projectApprovals.projectId, projectIds),
      orderBy: [desc(schema.projectApprovals.createdAt)],
    }),
    db.query.projectCheckpoints.findMany({
      where: inArray(schema.projectCheckpoints.projectId, projectIds),
      orderBy: [desc(schema.projectCheckpoints.createdAt)],
    }),
    db.query.projectEvents.findMany({
      where: inArray(schema.projectEvents.projectId, projectIds),
      orderBy: [desc(schema.projectEvents.createdAt)],
    }),
    db.query.projectEventOutbox.findMany({
      where: inArray(schema.projectEventOutbox.projectId, projectIds),
      orderBy: [desc(schema.projectEventOutbox.createdAt)],
    }),
    db.query.projectRecoveryDecisions.findMany({
      where: inArray(schema.projectRecoveryDecisions.projectId, projectIds),
      orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
    }),
  ])
  const savedDraftsByProject = groupSavedDraftEvents(projectEvents)
  const conversationIds = projects
    .map((project) => project.primaryConversationId)
    .filter((id): id is string => Boolean(id))
  const [conversations, messages, workspaces, agentRuns] = conversationIds.length > 0
    ? await Promise.all([
        db.query.conversations.findMany({
          where: inArray(schema.conversations.id, conversationIds),
        }),
        db.query.messages.findMany({
          where: inArray(schema.messages.conversationId, conversationIds),
          orderBy: [desc(schema.messages.createdAt)],
        }),
        db.query.workspaces.findMany({
          where: inArray(schema.workspaces.conversationId, conversationIds),
        }),
        db.query.agentRuns.findMany({
          where: inArray(schema.agentRuns.conversationId, conversationIds),
          orderBy: [desc(schema.agentRuns.startedAt)],
        }),
      ])
    : [[], [], [], []] as const
  const taskIds = tasks.map((task) => task.id)
  const dependencies = taskIds.length > 0
    ? await db.query.projectTaskDependencies.findMany({
        where: inArray(schema.projectTaskDependencies.taskId, taskIds),
      })
    : []

  const graphs = projects
    .map((project) => projectToGraph({
      project,
      tasks: tasks.filter((task) => task.projectId === project.id),
      dependencies,
      approvals: approvals.filter((approval) => approval.projectId === project.id),
      checkpoints: checkpoints.filter((checkpoint) => checkpoint.projectId === project.id),
      recoveryDecisions: recoveryDecisions.filter((decision) => decision.projectId === project.id),
      projectEvents: projectEvents.filter((event) => event.projectId === project.id),
      projectOutbox: projectOutbox.filter((outbox) => outbox.projectId === project.id),
      savedDrafts: savedDraftsByProject.get(project.id) ?? [],
      conversation: project.primaryConversationId
        ? conversations.find((conversation) => conversation.id === project.primaryConversationId) ?? null
        : null,
      workspace: project.primaryConversationId
        ? workspaces.find((workspace) => workspace.conversationId === project.primaryConversationId) ?? null
        : null,
      messages: project.primaryConversationId
        ? messages.filter((message) => message.conversationId === project.primaryConversationId)
        : [],
      agentRuns: project.primaryConversationId
        ? agentRuns.filter((run) => run.conversationId === project.primaryConversationId)
        : [],
    }))
    .filter((graph): graph is GraphRunProjection => graph !== null)

  return GraphRuntimeGateSnapshotSchema.parse({
    generatedAt: Date.now(),
    summary: {
      graphs: graphs.length,
      nodes: graphs.reduce((sum, graph) => sum + graph.nodes.length, 0),
      waitingHuman: graphs.reduce((sum, graph) => sum + graph.nodes.filter((node) => node.status === 'waiting_human').length, 0),
      blocked: graphs.reduce((sum, graph) => sum + graph.nodes.filter((node) => node.status === 'blocked' || node.status === 'failed').length, 0),
      checkpoints: graphs.reduce((sum, graph) => sum + graph.nodes.filter((node) => node.nodeType === 'checkpoint').length, 0),
      savedDrafts: graphs.reduce((sum, graph) => sum + graph.savedDraftCount, 0),
      draftReviews: graphs.reduce((sum, graph) => sum + graph.draftReviewCount, 0),
      runtimePlanCompileReady: graphs.filter((graph) => graph.runtimePlanCompileStatus === 'ready').length,
      runtimePlanCompileBlocked: graphs.filter((graph) => graph.runtimePlanCompileStatus === 'blocked').length,
      checkpointReplayPreviewReady: graphs.filter((graph) => graph.checkpointReplayPreviewStatus === 'ready').length,
      checkpointReplayPreviewBlocked: graphs.filter((graph) => graph.checkpointReplayPreviewStatus === 'blocked').length,
      checkpointReplayApprovalRequested: graphs.filter((graph) => graph.checkpointReplayApprovalStatus === 'requested').length,
      checkpointReplayApprovalApproved: graphs.filter((graph) => graph.checkpointReplayApprovalStatus === 'approved').length,
      checkpointReplayApprovalBlocked: graphs.filter((graph) => graph.checkpointReplayApprovalStatus === 'blocked').length,
      checkpointReplayExecutionCandidateReady: graphs.filter((graph) => graph.checkpointReplayExecutionCandidateStatus === 'ready').length,
      checkpointReplayExecutionCandidateBlocked: graphs.filter((graph) => graph.checkpointReplayExecutionCandidateStatus === 'blocked').length,
      checkpointReplayDryRunReady: graphs.filter((graph) => graph.checkpointReplayDryRunStatus === 'ready').length,
      checkpointReplayDryRunBlocked: graphs.filter((graph) => graph.checkpointReplayDryRunStatus === 'blocked').length,
      checkpointReplayResumeApprovalRequested: graphs.filter((graph) => graph.checkpointReplayResumeApprovalStatus === 'requested').length,
      checkpointReplayResumeApprovalApproved: graphs.filter((graph) => graph.checkpointReplayResumeApprovalStatus === 'approved').length,
      checkpointReplayResumeApprovalBlocked: graphs.filter((graph) => graph.checkpointReplayResumeApprovalStatus === 'blocked').length,
      checkpointReplayResumeExecutionGateReady: graphs.filter((graph) => graph.checkpointReplayResumeExecutionGateStatus === 'ready').length,
      checkpointReplayResumeExecutionGateBlocked: graphs.filter((graph) => graph.checkpointReplayResumeExecutionGateStatus === 'blocked').length,
      checkpointResumeAdapterSpikeReady: graphs.filter((graph) => graph.checkpointResumeAdapterSpikeStatus === 'ready').length,
      checkpointResumeAdapterSpikeBlocked: graphs.filter((graph) => graph.checkpointResumeAdapterSpikeStatus === 'blocked').length,
      checkpointResumeDecisionSchemaGateReady: graphs.filter((graph) => graph.checkpointResumeDecisionSchemaGateStatus === 'ready').length,
      checkpointResumeDecisionSchemaGateBlocked: graphs.filter((graph) => graph.checkpointResumeDecisionSchemaGateStatus === 'blocked').length,
      checkpointResumeWritePlanReady: graphs.filter((graph) => graph.checkpointResumeWritePlanStatus === 'ready').length,
      checkpointResumeWritePlanBlocked: graphs.filter((graph) => graph.checkpointResumeWritePlanStatus === 'blocked').length,
      checkpointResumeExecutionDryRunReady: graphs.filter((graph) => graph.checkpointResumeExecutionDryRunStatus === 'ready').length,
      checkpointResumeExecutionDryRunBlocked: graphs.filter((graph) => graph.checkpointResumeExecutionDryRunStatus === 'blocked').length,
      checkpointResumeMutationReady: graphs.filter((graph) => graph.checkpointResumeMutationStatus === 'ready').length,
      checkpointResumeMutationBlocked: graphs.filter((graph) => graph.checkpointResumeMutationStatus === 'blocked').length,
      checkpointResumeMutationExecuted: graphs.filter((graph) => graph.checkpointResumeMutationStatus === 'executed').length,
      checkpointResumePostMutationVerifyReady: graphs.filter((graph) => graph.checkpointResumePostMutationVerifyStatus === 'ready').length,
      checkpointResumePostMutationVerifyBlocked: graphs.filter((graph) => graph.checkpointResumePostMutationVerifyStatus === 'blocked').length,
      checkpointResumeRestoreReadinessReady: graphs.filter((graph) => graph.checkpointResumeRestoreReadinessStatus === 'ready').length,
      checkpointResumeRestoreReadinessBlocked: graphs.filter((graph) => graph.checkpointResumeRestoreReadinessStatus === 'blocked').length,
      checkpointResumeRestoreExecutionPlanReady: graphs.filter((graph) => graph.checkpointResumeRestoreExecutionPlanStatus === 'ready').length,
      checkpointResumeRestoreExecutionPlanBlocked: graphs.filter((graph) => graph.checkpointResumeRestoreExecutionPlanStatus === 'blocked').length,
      checkpointResumeRestoreMutationDryRunReady: graphs.filter((graph) => graph.checkpointResumeRestoreMutationDryRunStatus === 'ready').length,
      checkpointResumeRestoreMutationDryRunBlocked: graphs.filter((graph) => graph.checkpointResumeRestoreMutationDryRunStatus === 'blocked').length,
      checkpointResumeRestoreMutationReady: graphs.filter((graph) => graph.checkpointResumeRestoreMutationStatus === 'ready').length,
      checkpointResumeRestoreMutationBlocked: graphs.filter((graph) => graph.checkpointResumeRestoreMutationStatus === 'blocked').length,
      checkpointResumeRestoreMutationExecuted: graphs.filter((graph) => graph.checkpointResumeRestoreMutationStatus === 'executed').length,
      checkpointResumeRestorePostMutationVerifyReady: graphs.filter((graph) => graph.checkpointResumeRestorePostMutationVerifyStatus === 'ready').length,
      checkpointResumeRestorePostMutationVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeRestorePostMutationVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreAdapterReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreAdapterStatus === 'ready').length,
      checkpointResumeCheckpointRestoreAdapterBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreAdapterStatus === 'blocked').length,
      checkpointResumeCheckpointRestorePostAdapterVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestorePostAdapterVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestorePostAdapterVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestorePostAdapterVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeReadinessReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeReadinessStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeReadinessBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeReadinessStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeDryRunReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDryRunStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeDryRunBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDryRunStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeMutationReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeMutationStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeMutationBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeMutationStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeMutationExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeMutationStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeExecutionGateReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeExecutionGateBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalRequested: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus === 'requested').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalApproved: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus === 'approved').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRequested: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus === 'requested').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalApproved: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus === 'approved').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRequested: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus === 'requested').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalApproved: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus === 'approved').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus === 'blocked').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationExecuted: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus === 'executed').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyReady: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyStatus === 'ready').length,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyBlocked: graphs.filter((graph) => graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyStatus === 'blocked').length,
    },
    graphs,
  })
}

export async function saveGraphDraft(input: SaveGraphDraftInput): Promise<GraphDraftRecord> {
  const projectId = input.projectId.trim()
  const savedBy = input.savedBy.trim()
  if (!projectId || !savedBy) {
    throw new GraphRuntimeGateServiceError('projectId and savedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const graph = await getGraphForProject(projectId)
  if (!graph) {
    throw new GraphRuntimeGateServiceError(`Graph draft not found for project: ${projectId}`, 'GRAPH_RUNTIME_DRAFT_NOT_FOUND')
  }

  const previousDrafts = await listSavedDraftRecords(projectId)
  const graphVersion = previousDrafts.length + 1
  const reason = input.reason?.trim() || null
  const event = await appendProjectEvent({
    projectId,
    taskId: null,
    type: GRAPH_DRAFT_SAVED_EVENT,
    actorType: 'user',
    actorId: savedBy,
    idempotencyKey: input.idempotencyKey?.trim() || null,
    payload: {
      type: GRAPH_DRAFT_SAVED_EVENT,
      graphId: graph.id,
      graphVersion,
      savedBy,
      reason,
      graphDraft: graph,
    },
  })

  return eventToDraftRecord(event) ?? GraphDraftRecordSchema.parse({
    id: `gdr_${event.id}`,
    projectId,
    graphId: graph.id,
    graphVersion,
    savedBy,
    reason,
    sourceEventId: event.id,
    savedAt: event.createdAt,
    graph,
  })
}

export async function listSavedDraftRecords(projectId: string): Promise<GraphDraftRecord[]> {
  const events = await db.query.projectEvents.findMany({
    where: eq(schema.projectEvents.projectId, projectId),
    orderBy: [asc(schema.projectEvents.eventOrdinal)],
  })
  return events
    .filter((event) => event.type === GRAPH_DRAFT_SAVED_EVENT)
    .map(eventToDraftRecord)
    .filter((record): record is GraphDraftRecord => record !== null)
}

export async function requestGraphDraftReview(
  input: RequestGraphDraftReviewInput,
): Promise<{ review: GraphDraftReviewRecord; created: boolean }> {
  const projectId = input.projectId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!projectId || !requestedBy) {
    throw new GraphRuntimeGateServiceError('projectId and requestedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const savedDrafts = await listSavedDraftRecords(projectId)
  const requestedSourceEventId = input.sourceEventId?.trim() || null
  const selectedDraft = requestedSourceEventId
    ? savedDrafts.find((draft) => draft.sourceEventId === requestedSourceEventId) ?? null
    : savedDrafts.at(-1) ?? null
  if (!selectedDraft) {
    throw new GraphRuntimeGateServiceError(
      `Saved graph draft not found for project: ${projectId}`,
      'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND',
    )
  }

  const existing = (await listGraphDraftReviewRecords(projectId))
    .find((review) => review.graphDraftEventId === selectedDraft.sourceEventId)
  if (existing) return { review: existing, created: false }

  const reason = input.reason?.trim() || null
  const approval = await createProjectApproval({
    projectId,
    taskId: null,
    riskLevel: 'low',
    request: {
      kind: GRAPH_DRAFT_REVIEW_KIND,
      graphDraftEventId: selectedDraft.sourceEventId,
      graphId: selectedDraft.graphId,
      graphVersion: selectedDraft.graphVersion,
      requestedBy,
      reason,
      executionPolicy: 'review_only_no_execution',
      forbiddenRuntimeActions: [
        'langgraph_adapter',
        'agentrunner_dispatch_replacement',
        'node_retry',
        'checkpoint_resume',
        'remote_runner_execution',
      ],
    },
  })

  const event = await appendProjectEvent({
    projectId,
    taskId: null,
    type: GRAPH_DRAFT_REVIEW_REQUESTED_EVENT,
    actorType: 'user',
    actorId: requestedBy,
    idempotencyKey: `graph.draft.review_requested:${selectedDraft.sourceEventId}`,
    payload: {
      type: GRAPH_DRAFT_REVIEW_REQUESTED_EVENT,
      approvalId: approval.id,
      graphDraftEventId: selectedDraft.sourceEventId,
      graphId: selectedDraft.graphId,
      graphVersion: selectedDraft.graphVersion,
      requestedBy,
      reason,
    },
  })

  return { review: approvalToDraftReviewRecord(approval, event.id)!, created: true }
}

export async function listGraphDraftReviewRecords(projectId: string): Promise<GraphDraftReviewRecord[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [asc(schema.projectApprovals.createdAt)],
  })
  return approvals
    .map((approval) => approvalToDraftReviewRecord(approval, null))
    .filter((record): record is GraphDraftReviewRecord => record !== null)
}

export async function compileApprovedGraphDraft(input: CompileRuntimePlanInput): Promise<RuntimePlanCompileResult> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const [savedDrafts, reviews] = await Promise.all([
    listSavedDraftRecords(projectId),
    listGraphDraftReviewRecords(projectId),
  ])
  const requestedApprovalId = input.approvalId?.trim() || null
  const selectedReview = requestedApprovalId
    ? reviews.find((review) => review.approvalId === requestedApprovalId) ?? null
    : [...reviews].reverse().find((review) => review.approvalStatus === 'APPROVED') ?? null
  if (!selectedReview || selectedReview.approvalStatus !== 'APPROVED') {
    return RuntimePlanCompileResultSchema.parse({
      id: `gpc_${projectId}`,
      projectId,
      graphId: `graph_${projectId}`,
      graphVersion: null,
      graphDraftEventId: null,
      approvalId: requestedApprovalId,
      status: 'blocked',
      nodeCount: 0,
      edgeCount: 0,
      checks: [{
        id: 'approved-review-required',
        label: 'Approved graph draft review exists',
        status: 'fail',
        detail: 'Runtime plan compile requires an APPROVED graph_draft_review approval.',
      }],
      plan: null,
    })
  }

  const selectedDraft = savedDrafts.find((draft) => draft.sourceEventId === selectedReview.graphDraftEventId) ?? null
  if (!selectedDraft) {
    return RuntimePlanCompileResultSchema.parse({
      id: `gpc_${projectId}`,
      projectId,
      graphId: selectedReview.graphId,
      graphVersion: selectedReview.graphVersion,
      graphDraftEventId: selectedReview.graphDraftEventId,
      approvalId: selectedReview.approvalId,
      status: 'blocked',
      nodeCount: 0,
      edgeCount: 0,
      checks: [{
        id: 'saved-draft-required',
        label: 'Reviewed saved draft exists',
        status: 'fail',
        detail: `Saved graph draft event ${selectedReview.graphDraftEventId} was not found.`,
      }],
      plan: null,
    })
  }

  const checks = buildRuntimePlanChecks(selectedDraft.graph)
  const status = checks.every((check) => check.status === 'pass') ? 'ready' : 'blocked'
  const plan = {
    entryNodeId: selectedDraft.graph.plannerNode,
    nodeIds: selectedDraft.graph.nodes.map((node) => node.id),
    edgeIds: selectedDraft.graph.edges.map((edge) => edge.id),
    humanGateNodeIds: selectedDraft.graph.nodes.filter((node) => node.nodeType === 'human_gate').map((node) => node.id),
    checkpointNodeIds: selectedDraft.graph.nodes.filter((node) => node.nodeType === 'checkpoint').map((node) => node.id),
    executionPolicy: 'compile_only_no_execution' as const,
  }

  return RuntimePlanCompileResultSchema.parse({
    id: `gpc_${selectedReview.approvalId}`,
    projectId,
    graphId: selectedDraft.graphId,
    graphVersion: selectedDraft.graphVersion,
    graphDraftEventId: selectedDraft.sourceEventId,
    approvalId: selectedReview.approvalId,
    status,
    nodeCount: selectedDraft.graph.nodes.length,
    edgeCount: selectedDraft.graph.edges.length,
    checks,
    plan,
  })
}

export async function previewCheckpointReplay(input: PreviewCheckpointReplayInput): Promise<CheckpointReplayPreviewResult> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const [checkpoints, currentSnapshot, compile] = await Promise.all([
    listProjectRecoveryCheckpoints(projectId),
    getProjectRecoverySnapshot(projectId),
    compileApprovedGraphDraft({ projectId }),
  ])
  const checkpointId = input.checkpointId?.trim() || null
  const checkpoint = checkpointId
    ? checkpoints.find((entry) => entry.id === checkpointId) ?? null
    : checkpoints[0] ?? null
  return buildCheckpointReplayPreview({
    projectId,
    checkpoint,
    currentSnapshot,
    compile,
  })
}

export async function requestCheckpointReplayApproval(
  input: RequestCheckpointReplayApprovalInput,
): Promise<{ approval: CheckpointReplayApprovalRecord; created: boolean }> {
  const projectId = input.projectId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!projectId || !requestedBy) {
    throw new GraphRuntimeGateServiceError('projectId and requestedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const replay = await previewCheckpointReplay({ projectId, checkpointId: input.checkpointId })
  if (replay.status !== 'ready' || !replay.checkpointId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint replay approval requires a ready replay preview.',
      'GRAPH_RUNTIME_REPLAY_PREVIEW_BLOCKED',
    )
  }
  if (!replay.compileStatus || replay.compileStatus !== 'ready') {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint replay approval requires a ready runtime plan compile result.',
      'GRAPH_RUNTIME_REPLAY_PREVIEW_BLOCKED',
    )
  }
  if (!replay.compileApprovalId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint replay approval requires compile approval evidence.',
      'GRAPH_RUNTIME_REPLAY_PREVIEW_BLOCKED',
    )
  }

  const existing = (await listCheckpointReplayApprovalRecords(projectId))
    .find((record) => record.checkpointReplayPreviewId === replay.id)
  if (existing) return { approval: existing, created: false }

  const reason = input.reason?.trim() || null
  const approval = await createProjectApproval({
    projectId,
    taskId: null,
    riskLevel: 'medium',
    request: {
      kind: CHECKPOINT_REPLAY_APPROVAL_KIND,
      checkpointReplayPreviewId: replay.id,
      checkpointId: replay.checkpointId,
      checkpointLabel: replay.checkpointLabel,
      checkpointEventOrdinal: replay.checkpointEventOrdinal,
      currentEventOrdinal: replay.currentEventOrdinal,
      compileApprovalId: replay.compileApprovalId,
      requestedBy,
      reason,
      executionPolicy: 'approval_only_no_execution',
      forbiddenRuntimeActions: [
        'checkpoint_restore',
        'checkpoint_resume',
        'langgraph_adapter',
        'agentrunner_dispatch',
        'node_retry',
        'lease_release',
        'queue_mutation',
        'remote_runner_execution',
      ],
    },
  })

  return { approval: approvalToReplayApprovalRecord(approval)!, created: true }
}

export async function listCheckpointReplayApprovalRecords(projectId: string): Promise<CheckpointReplayApprovalRecord[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [asc(schema.projectApprovals.createdAt)],
  })
  return approvals
    .map(approvalToReplayApprovalRecord)
    .filter((record): record is CheckpointReplayApprovalRecord => record !== null)
}

export async function getCheckpointReplayExecutionCandidate(
  input: GetCheckpointReplayExecutionCandidateInput,
): Promise<CheckpointReplayExecutionCandidate> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [asc(schema.projectApprovals.createdAt)],
  })
  const replayApprovals = approvals
    .map(approvalToReplayApprovalRecord)
    .filter((record): record is CheckpointReplayApprovalRecord => record !== null)
  const requestedApprovalId = input.approvalId?.trim() || null
  const selected = requestedApprovalId
    ? replayApprovals.find((record) => record.approvalId === requestedApprovalId) ?? null
    : [...replayApprovals].reverse().find((record) => record.approvalStatus === 'APPROVED') ?? replayApprovals.at(-1) ?? null
  return buildReplayExecutionCandidate(projectId, selected)
}

export async function previewCheckpointReplayDryRun(
  input: PreviewCheckpointReplayDryRunInput,
): Promise<CheckpointReplayDryRun> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const [candidate, checkpoints, currentSnapshot] = await Promise.all([
    getCheckpointReplayExecutionCandidate({ projectId, approvalId: input.approvalId }),
    listProjectRecoveryCheckpoints(projectId),
    getProjectRecoverySnapshot(projectId),
  ])
  const checkpoint = candidate.checkpointId
    ? checkpoints.find((entry) => entry.id === candidate.checkpointId) ?? null
    : null
  return buildReplayDryRun({ projectId, candidate, checkpoint, currentSnapshot })
}

export async function requestCheckpointReplayResumeApproval(
  input: RequestCheckpointReplayResumeApprovalInput,
): Promise<{ approval: CheckpointReplayResumeApprovalRecord; created: boolean }> {
  const projectId = input.projectId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!projectId || !requestedBy) {
    throw new GraphRuntimeGateServiceError('projectId and requestedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const dryRun = await previewCheckpointReplayDryRun({ projectId, approvalId: input.approvalId })
  if (dryRun.status !== 'ready' || !dryRun.approvalId || !dryRun.checkpointId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint replay resume approval requires a ready replay dry-run.',
      'GRAPH_RUNTIME_REPLAY_DRY_RUN_BLOCKED',
    )
  }

  const existing = (await listCheckpointReplayResumeApprovalRecords(projectId))
    .find((record) => record.checkpointReplayDryRunId === dryRun.id)
  if (existing) return { approval: existing, created: false }

  const reason = input.reason?.trim() || null
  const approval = await createProjectApproval({
    projectId,
    taskId: null,
    riskLevel: 'high',
    request: {
      kind: CHECKPOINT_REPLAY_RESUME_APPROVAL_KIND,
      checkpointReplayDryRunId: dryRun.id,
      checkpointReplayCandidateId: dryRun.candidateId,
      checkpointId: dryRun.checkpointId,
      candidateApprovalId: dryRun.approvalId,
      requestedBy,
      reason,
      executionPolicy: 'resume_approval_only_no_execution',
      forbiddenRuntimeActions: [
        'checkpoint_restore',
        'checkpoint_resume',
        'langgraph_adapter',
        'agentrunner_dispatch',
        'node_retry',
        'lease_release',
        'queue_mutation',
        'task_mutation',
        'recovery_decision_write',
        'remote_runner_execution',
      ],
    },
  })

  return { approval: approvalToReplayResumeApprovalRecord(approval)!, created: true }
}

export async function listCheckpointReplayResumeApprovalRecords(projectId: string): Promise<CheckpointReplayResumeApprovalRecord[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [asc(schema.projectApprovals.createdAt)],
  })
  return approvals
    .map(approvalToReplayResumeApprovalRecord)
    .filter((record): record is CheckpointReplayResumeApprovalRecord => record !== null)
}

export async function getCheckpointReplayResumeExecutionGate(
  input: GetCheckpointReplayResumeExecutionGateInput,
): Promise<CheckpointReplayResumeExecutionGate> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const records = await listCheckpointReplayResumeApprovalRecords(projectId)
  const requestedApprovalId = input.approvalId?.trim() || null
  const selected = requestedApprovalId
    ? records.find((record) => record.approvalId === requestedApprovalId) ?? null
    : [...records].reverse().find((record) => record.approvalStatus === 'APPROVED') ?? records.at(-1) ?? null
  return buildReplayResumeExecutionGate(projectId, selected)
}

export async function getCheckpointResumeAdapterSpike(
  input: GetCheckpointResumeAdapterSpikeInput,
): Promise<CheckpointResumeAdapterSpike> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const gate = await getCheckpointReplayResumeExecutionGate({ projectId, approvalId: input.approvalId })
  return buildCheckpointResumeAdapterSpike(projectId, gate)
}

export async function getCheckpointResumeDecisionSchemaGate(
  input: GetCheckpointResumeDecisionSchemaGateInput,
): Promise<CheckpointResumeDecisionSchemaGate> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const spike = await getCheckpointResumeAdapterSpike({ projectId, approvalId: input.approvalId })
  return buildCheckpointResumeDecisionSchemaGate(projectId, spike)
}

export async function getCheckpointResumeWritePlan(
  input: GetCheckpointResumeWritePlanInput,
): Promise<CheckpointResumeWritePlan> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const gate = await getCheckpointResumeDecisionSchemaGate({ projectId, approvalId: input.approvalId })
  return buildCheckpointResumeWritePlan(projectId, gate)
}

export async function getCheckpointResumeExecutionDryRun(
  input: GetCheckpointResumeExecutionDryRunInput,
): Promise<CheckpointResumeExecutionDryRun> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const [plan, recoveryDecisions] = await Promise.all([
    getCheckpointResumeWritePlan({ projectId, approvalId: input.approvalId }),
    db.query.projectRecoveryDecisions.findMany({
      where: eq(schema.projectRecoveryDecisions.projectId, projectId),
      orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
    }),
  ])
  return buildCheckpointResumeExecutionDryRun(projectId, plan, recoveryDecisions)
}

export async function executeCheckpointResumeMutation(
  input: ExecuteCheckpointResumeMutationInput,
): Promise<CheckpointResumeMutationResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  if (!projectId || !executedBy || !Number.isInteger(input.expectedVersion)) {
    throw new GraphRuntimeGateServiceError(
      'projectId, expectedVersion, and executedBy are required',
      'GRAPH_RUNTIME_INVALID_INPUT',
    )
  }

  const requestedApprovalId = input.approvalId?.trim() || null
  const existingApplied = requestedApprovalId
    ? await findMatchingCheckpointResumeDecision(projectId, requestedApprovalId, input.expectedVersion)
    : null
  if (existingApplied) {
    const approval = await db.query.projectApprovals.findFirst({ where: eq(schema.projectApprovals.id, requestedApprovalId!) })
    const auditEvent = await findCheckpointResumeAuditEvent(projectId, existingApplied.payload.idempotencyKey)
    return CheckpointResumeMutationResultSchema.parse({
      id: `crma_${existingApplied.id}`,
      projectId,
      status: 'already_applied',
      executionDryRunId: typeof existingApplied.payload.executionDryRunId === 'string' ? existingApplied.payload.executionDryRunId : `cred_${requestedApprovalId}`,
      writePlanId: typeof existingApplied.payload.writePlanId === 'string' ? existingApplied.payload.writePlanId : `crwp_${requestedApprovalId}`,
      idempotencyKey: typeof existingApplied.payload.idempotencyKey === 'string'
        ? existingApplied.payload.idempotencyKey
        : `checkpoint_resume:${projectId}:${existingApplied.checkpointId ?? 'unknown'}:${requestedApprovalId}:v${input.expectedVersion}`,
      recoveryDecisionId: existingApplied.id,
      resumeApprovalId: requestedApprovalId,
      approvalStatus: approval?.status === 'EXECUTED' ? 'EXECUTED' : 'APPROVED',
      approvalVersion: approval?.version ?? input.expectedVersion,
      checkpointId: existingApplied.checkpointId ?? 'unknown',
      auditEventId: auditEvent?.id ?? null,
      executedWrites: 0,
      writeOrder: [
        'verify_approval_version',
        'insert_checkpoint_resume_decision',
        'mark_resume_approval_executed',
        'append_audit_evidence',
        'verify_resume_result',
      ],
      forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
      executionPolicy: 'mutation_adapter_no_runtime_resume',
      evidence: [{ kind: 'approval', id: requestedApprovalId, label: approval?.status ?? 'APPROVED' }],
      executedAt: Date.now(),
    })
  }

  const dryRun = await getCheckpointResumeExecutionDryRun({ projectId, approvalId: input.approvalId })
  if (dryRun.duplicateDecisionId) {
    const approval = dryRun.resumeApprovalId
      ? await db.query.projectApprovals.findFirst({ where: eq(schema.projectApprovals.id, dryRun.resumeApprovalId) })
      : null
    return CheckpointResumeMutationResultSchema.parse({
      id: `crma_${dryRun.duplicateDecisionId}`,
      projectId,
      status: 'already_applied',
      executionDryRunId: dryRun.id,
      writePlanId: dryRun.writePlanId,
      idempotencyKey: dryRun.idempotencyKey ?? `checkpoint_resume:${projectId}:${dryRun.checkpointId ?? 'unknown'}:${dryRun.resumeApprovalId ?? 'unknown'}:v${dryRun.expectedApprovalVersion ?? 'unknown'}`,
      recoveryDecisionId: dryRun.duplicateDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId ?? 'unknown',
      approvalStatus: approval?.status === 'EXECUTED' ? 'EXECUTED' : 'APPROVED',
      approvalVersion: approval?.version ?? dryRun.expectedApprovalVersion ?? 1,
      checkpointId: dryRun.checkpointId ?? 'unknown',
      auditEventId: null,
      executedWrites: 0,
      writeOrder: [
        'verify_approval_version',
        'insert_checkpoint_resume_decision',
        'mark_resume_approval_executed',
        'append_audit_evidence',
        'verify_resume_result',
      ],
      forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
      executionPolicy: 'mutation_adapter_no_runtime_resume',
      evidence: dryRun.evidence,
      executedAt: Date.now(),
    })
  }
  if (dryRun.status !== 'ready') {
    throw new GraphRuntimeGateServiceError(
      dryRun.blockedReasons[0] ?? 'Checkpoint resume execution dry-run is not ready',
      'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (!dryRun.resumeApprovalId || !dryRun.checkpointId || !dryRun.idempotencyKey || dryRun.expectedApprovalVersion === null) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint resume execution dry-run is missing required mutation fields',
      'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (input.expectedVersion !== dryRun.expectedApprovalVersion) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RESUME_MUTATION_VERSION_CONFLICT',
      'GRAPH_RUNTIME_RESUME_MUTATION_VERSION_CONFLICT',
    )
  }

  return db.transaction((tx) => {
    const duplicate = findMatchingCheckpointResumeDecisionTx(tx, {
      projectId,
      checkpointId: dryRun.checkpointId!,
      resumeApprovalId: dryRun.resumeApprovalId!,
      expectedApprovalVersion: dryRun.expectedApprovalVersion!,
    })
    if (duplicate) {
      const approval = tx.select().from(schema.projectApprovals).where(eq(schema.projectApprovals.id, dryRun.resumeApprovalId!)).get()
      return CheckpointResumeMutationResultSchema.parse({
        id: `crma_${duplicate.id}`,
        projectId,
        status: 'already_applied',
        executionDryRunId: dryRun.id,
        writePlanId: dryRun.writePlanId,
        idempotencyKey: dryRun.idempotencyKey!,
        recoveryDecisionId: duplicate.id,
        resumeApprovalId: dryRun.resumeApprovalId!,
        approvalStatus: approval?.status === 'EXECUTED' ? 'EXECUTED' : 'APPROVED',
        approvalVersion: approval?.version ?? dryRun.expectedApprovalVersion!,
        checkpointId: dryRun.checkpointId!,
        auditEventId: null,
        executedWrites: 0,
        writeOrder: [
          'verify_approval_version',
          'insert_checkpoint_resume_decision',
          'mark_resume_approval_executed',
          'append_audit_evidence',
          'verify_resume_result',
        ],
        forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
        executionPolicy: 'mutation_adapter_no_runtime_resume',
        evidence: dryRun.evidence,
        executedAt: Date.now(),
      })
    }

    const approval = tx.select().from(schema.projectApprovals).where(eq(schema.projectApprovals.id, dryRun.resumeApprovalId!)).get()
    if (!approval || approval.projectId !== projectId || approval.status !== 'APPROVED') {
      throw new GraphRuntimeGateServiceError(
        'Resume approval is not APPROVED for this project',
        'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE',
      )
    }
    if (approval.version !== input.expectedVersion) {
      throw new GraphRuntimeGateServiceError(
        'GRAPH_RUNTIME_RESUME_MUTATION_VERSION_CONFLICT',
        'GRAPH_RUNTIME_RESUME_MUTATION_VERSION_CONFLICT',
      )
    }

    const now = Date.now()
    const recoveryDecisionId = newProjectRecoveryDecisionId()
    const reason = input.reason?.trim() || `Checkpoint resume mutation via approval ${dryRun.resumeApprovalId}.`
    tx.insert(schema.projectRecoveryDecisions).values({
      id: recoveryDecisionId,
      projectId,
      checkpointId: dryRun.checkpointId!,
      action: 'checkpoint_resume',
      status: 'applied',
      actorId: executedBy,
      reason,
      payload: {
        resumeApprovalId: dryRun.resumeApprovalId!,
        expectedApprovalVersion: dryRun.expectedApprovalVersion!,
        checkpointId: dryRun.checkpointId!,
        executionDryRunId: dryRun.id,
        writePlanId: dryRun.writePlanId,
        idempotencyKey: dryRun.idempotencyKey!,
      },
      createdAt: now,
    }).run()

    tx.update(schema.projectApprovals)
      .set({
        status: 'EXECUTED',
        resolvedBy: executedBy,
        version: approval.version + 1,
        resolvedAt: now,
      })
      .where(and(eq(schema.projectApprovals.id, approval.id), eq(schema.projectApprovals.version, approval.version)))
      .run()

    const executedApproval = tx.select().from(schema.projectApprovals).where(eq(schema.projectApprovals.id, approval.id)).get()
    if (!executedApproval || executedApproval.status !== 'EXECUTED') {
      throw new GraphRuntimeGateServiceError(
        'Resume approval execution failed',
        'GRAPH_RUNTIME_RESUME_MUTATION_VERSION_CONFLICT',
      )
    }

    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESUME_EXECUTED_EVENT,
      recoveryDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId!,
      expectedApprovalVersion: dryRun.expectedApprovalVersion!,
      checkpointId: dryRun.checkpointId!,
      executionDryRunId: dryRun.id,
      writePlanId: dryRun.writePlanId,
      idempotencyKey: dryRun.idempotencyKey!,
      reason,
      forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESUME_EXECUTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: `checkpoint.resume.executed:${dryRun.idempotencyKey!}`,
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint resume audit event was not created',
        'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeMutationResultSchema.parse({
      id: `crma_${recoveryDecisionId}`,
      projectId,
      status: 'executed',
      executionDryRunId: dryRun.id,
      writePlanId: dryRun.writePlanId,
      idempotencyKey: dryRun.idempotencyKey!,
      recoveryDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId!,
      approvalStatus: 'EXECUTED',
      approvalVersion: executedApproval.version,
      checkpointId: dryRun.checkpointId!,
      auditEventId: auditEvent.id,
      executedWrites: 3,
      writeOrder: [
        'verify_approval_version',
        'insert_checkpoint_resume_decision',
        'mark_resume_approval_executed',
        'append_audit_evidence',
        'verify_resume_result',
      ],
      forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
      executionPolicy: 'mutation_adapter_no_runtime_resume',
      evidence: [
        ...dryRun.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESUME_EXECUTED_EVENT },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumePostMutationVerification(
  input: GetCheckpointResumePostMutationVerificationInput,
): Promise<CheckpointResumePostMutationVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const decisions = await db.query.projectRecoveryDecisions.findMany({
    where: eq(schema.projectRecoveryDecisions.projectId, projectId),
    orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
  })
  const decision = findCheckpointResumeDecisionForVerification(decisions, approvalId)
  const resumeApprovalId = typeof decision?.payload.resumeApprovalId === 'string'
    ? decision.payload.resumeApprovalId
    : approvalId
  const [approval, auditEvent, graph] = await Promise.all([
    resumeApprovalId
      ? db.query.projectApprovals.findFirst({ where: eq(schema.projectApprovals.id, resumeApprovalId) }).then((row) => row ?? null)
      : Promise.resolve(null),
    decision ? findCheckpointResumeAuditEvent(projectId, decision.payload.idempotencyKey) : Promise.resolve(null),
    getGraphForProject(projectId),
  ])
  const outbox = auditEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, auditEvent.id) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus = graph?.checkpointResumeMutationStatus ?? null
  return buildCheckpointResumePostMutationVerification({
    projectId,
    decision,
    approval,
    auditEvent,
    outbox,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeRestoreReadiness(
  input: GetCheckpointResumeRestoreReadinessInput,
): Promise<CheckpointResumeRestoreReadiness> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const verification = await getCheckpointResumePostMutationVerification({ projectId, approvalId })
  const [project, tasks, checkpoint, currentSnapshot] = await Promise.all([
    db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) }).then((row) => row ?? null),
    db.query.projectTasks.findMany({ where: eq(schema.projectTasks.projectId, projectId) }),
    verification.checkpointId
      ? db.query.projectCheckpoints.findFirst({ where: eq(schema.projectCheckpoints.id, verification.checkpointId) }).then((row) => row ?? null)
      : Promise.resolve(null),
    getProjectRecoverySnapshot(projectId),
  ])
  if (!project) {
    throw new GraphRuntimeGateServiceError(`Project not found: ${projectId}`, 'GRAPH_RUNTIME_PROJECT_NOT_FOUND')
  }

  const decision = verification.recoveryDecisionId
    ? await db.query.projectRecoveryDecisions.findFirst({ where: eq(schema.projectRecoveryDecisions.id, verification.recoveryDecisionId) }).then((row) => row ?? null)
    : null
  return buildCheckpointResumeRestoreReadiness({
    projectId,
    project,
    tasks,
    checkpoint,
    decision,
    verification,
    currentSnapshot,
  })
}

export async function getCheckpointResumeRestoreExecutionPlan(
  input: GetCheckpointResumeRestoreExecutionPlanInput,
): Promise<CheckpointResumeRestoreExecutionPlan> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const readiness = await getCheckpointResumeRestoreReadiness({
    projectId,
    approvalId: input.approvalId?.trim() || null,
  })
  return buildCheckpointResumeRestoreExecutionPlan(readiness)
}

export async function getCheckpointResumeRestoreMutationDryRun(
  input: GetCheckpointResumeRestoreMutationDryRunInput,
): Promise<CheckpointResumeRestoreMutationDryRun> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const plan = await getCheckpointResumeRestoreExecutionPlan({
    projectId,
    approvalId: input.approvalId?.trim() || null,
  })
  const duplicateEvent = plan.idempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, `checkpoint.resume.restore:${plan.idempotencyKey}`),
        ),
      }).then((row) => row ?? null)
    : null
  return buildCheckpointResumeRestoreMutationDryRun({ plan, duplicateEvent })
}

export async function executeCheckpointResumeRestoreMutation(
  input: ExecuteCheckpointResumeRestoreMutationInput,
): Promise<CheckpointResumeRestoreMutationResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  if (!projectId || !executedBy || !expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'projectId, expectedIdempotencyKey, and executedBy are required',
      'GRAPH_RUNTIME_INVALID_INPUT',
    )
  }

  const existingEvent = await findCheckpointResumeRestoreAuditEvent(projectId, expectedIdempotencyKey)
  if (existingEvent) {
    const decision = await findCheckpointResumeRestoreIntentDecision(projectId, expectedIdempotencyKey)
    return CheckpointResumeRestoreMutationResultSchema.parse({
      id: `crrma_${existingEvent.id}`,
      projectId,
      status: 'already_applied',
      restoreMutationDryRunId: stringPayload(existingEvent.payload, 'restoreMutationDryRunId') ?? `crrmd_${projectId}`,
      restoreExecutionPlanId: stringPayload(existingEvent.payload, 'restoreExecutionPlanId') ?? `crrep_${projectId}`,
      idempotencyKey: expectedIdempotencyKey,
      recoveryDecisionId: decision?.id ?? stringPayload(existingEvent.payload, 'recoveryDecisionId') ?? 'unknown_restore_decision',
      sourceRecoveryDecisionId: stringPayload(existingEvent.payload, 'sourceRecoveryDecisionId') ?? decision?.id ?? 'unknown_source_decision',
      resumeApprovalId: stringPayload(existingEvent.payload, 'resumeApprovalId') ?? 'unknown_resume_approval',
      checkpointId: stringPayload(existingEvent.payload, 'checkpointId') ?? 'unknown_checkpoint',
      auditEventId: existingEvent.id,
      executedWrites: 0,
      writeOrder: restoreMutationWriteOrder(),
      forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
      executionPolicy: 'restore_mutation_adapter_intent_only_no_runtime_restore',
      evidence: [{ kind: 'handoff', id: existingEvent.id, label: CHECKPOINT_RESUME_RESTORE_INTENT_RECORDED_EVENT }],
      executedAt: Date.now(),
    })
  }

  const dryRun = await getCheckpointResumeRestoreMutationDryRun({
    projectId,
    approvalId: input.approvalId?.trim() || null,
  })
  if (dryRun.status !== 'ready') {
    throw new GraphRuntimeGateServiceError(
      dryRun.blockedReasons[0] ?? 'Checkpoint resume restore mutation dry-run is not ready',
      'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (!dryRun.idempotencyKey || !dryRun.recoveryDecisionId || !dryRun.resumeApprovalId || !dryRun.checkpointId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint resume restore mutation dry-run is missing required mutation fields',
      'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (dryRun.idempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RESTORE_MUTATION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RESTORE_MUTATION_IDEMPOTENCY_CONFLICT',
    )
  }
  const restoreIdempotencyKey = dryRun.idempotencyKey
  const sourceRecoveryDecisionId = dryRun.recoveryDecisionId
  const resumeApprovalId = dryRun.resumeApprovalId
  const checkpointId = dryRun.checkpointId

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, `checkpoint.resume.restore:${restoreIdempotencyKey}`),
      ))
      .get()
    if (duplicateEvent) {
      const decision = findCheckpointResumeRestoreIntentDecisionTx(tx, projectId, restoreIdempotencyKey)
      return CheckpointResumeRestoreMutationResultSchema.parse({
        id: `crrma_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        restoreMutationDryRunId: dryRun.id,
        restoreExecutionPlanId: dryRun.restoreExecutionPlanId,
        idempotencyKey: restoreIdempotencyKey,
        recoveryDecisionId: decision?.id ?? stringPayload(duplicateEvent.payload, 'recoveryDecisionId') ?? 'unknown_restore_decision',
        sourceRecoveryDecisionId,
        resumeApprovalId,
        checkpointId,
        auditEventId: duplicateEvent.id,
        executedWrites: 0,
        writeOrder: restoreMutationWriteOrder(),
        forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
        executionPolicy: 'restore_mutation_adapter_intent_only_no_runtime_restore',
        evidence: dryRun.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const recoveryDecisionId = newProjectRecoveryDecisionId()
    const reason = input.reason?.trim() || `Checkpoint restore intent recorded for dry-run ${dryRun.id}.`
    tx.insert(schema.projectRecoveryDecisions).values({
      id: recoveryDecisionId,
      projectId,
      checkpointId,
      action: 'checkpoint_resume',
      status: 'applied',
      actorId: executedBy,
      reason,
      payload: {
        sourceRecoveryDecisionId,
        resumeApprovalId,
        checkpointId,
        restoreMutationDryRunId: dryRun.id,
        restoreExecutionPlanId: dryRun.restoreExecutionPlanId,
        restoreIdempotencyKey,
        executionPolicy: 'restore_mutation_adapter_intent_only_no_runtime_restore',
      },
      createdAt: now,
    }).run()

    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESUME_RESTORE_INTENT_RECORDED_EVENT,
      recoveryDecisionId,
      sourceRecoveryDecisionId,
      resumeApprovalId,
      checkpointId,
      restoreMutationDryRunId: dryRun.id,
      restoreExecutionPlanId: dryRun.restoreExecutionPlanId,
      idempotencyKey: restoreIdempotencyKey,
      reason,
      forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESUME_RESTORE_INTENT_RECORDED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: `checkpoint.resume.restore:${restoreIdempotencyKey}`,
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint resume restore audit event was not created',
        'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeRestoreMutationResultSchema.parse({
      id: `crrma_${recoveryDecisionId}`,
      projectId,
      status: 'executed',
      restoreMutationDryRunId: dryRun.id,
      restoreExecutionPlanId: dryRun.restoreExecutionPlanId,
      idempotencyKey: restoreIdempotencyKey,
      recoveryDecisionId,
      sourceRecoveryDecisionId,
      resumeApprovalId,
      checkpointId,
      auditEventId: auditEvent.id,
      executedWrites: 3,
      writeOrder: restoreMutationWriteOrder(),
      forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
      executionPolicy: 'restore_mutation_adapter_intent_only_no_runtime_restore',
      evidence: [
        ...dryRun.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESUME_RESTORE_INTENT_RECORDED_EVENT },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeRestorePostMutationVerification(
  input: GetCheckpointResumeRestorePostMutationVerificationInput,
): Promise<CheckpointResumeRestorePostMutationVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const decisions = await db.query.projectRecoveryDecisions.findMany({
    where: and(
      eq(schema.projectRecoveryDecisions.projectId, projectId),
      eq(schema.projectRecoveryDecisions.action, 'checkpoint_resume'),
    ),
    orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
  })
  const restoreDecision = findCheckpointResumeRestoreIntentDecisionForVerification(decisions, approvalId)
  const sourceDecisionId = stringPayload(restoreDecision?.payload, 'sourceRecoveryDecisionId')
  const idempotencyKey = stringPayload(restoreDecision?.payload, 'restoreIdempotencyKey')
  const [sourceDecision, auditEvent, graph] = await Promise.all([
    sourceDecisionId
      ? db.query.projectRecoveryDecisions.findFirst({ where: eq(schema.projectRecoveryDecisions.id, sourceDecisionId) }).then((row) => row ?? null)
      : Promise.resolve(null),
    idempotencyKey
      ? findCheckpointResumeRestoreAuditEvent(projectId, idempotencyKey)
      : Promise.resolve(null),
    getGraphForProject(projectId),
  ])
  const outbox = auditEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, auditEvent.id) }).then((row) => row ?? null)
    : null

  return buildCheckpointResumeRestorePostMutationVerification({
    projectId,
    restoreDecision,
    sourceDecision,
    auditEvent,
    outbox,
    graphProjectionStatus: graph?.checkpointResumeRestoreMutationStatus ?? null,
  })
}

export async function getCheckpointResumeCheckpointRestoreAdapterGate(
  input: GetCheckpointResumeCheckpointRestoreAdapterGateInput,
): Promise<CheckpointResumeCheckpointRestoreAdapterGate> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const verification = await getCheckpointResumeRestorePostMutationVerification({ projectId, approvalId })
  const checkpoint = verification.checkpointId
    ? await db.query.projectCheckpoints.findFirst({ where: eq(schema.projectCheckpoints.id, verification.checkpointId) }).then((row) => row ?? null)
    : null

  return buildCheckpointResumeCheckpointRestoreAdapterGate({
    verification,
    checkpoint,
  })
}

export async function executeCheckpointResumeCheckpointRestore(
  input: ExecuteCheckpointResumeCheckpointRestoreInput,
): Promise<CheckpointResumeCheckpointRestoreResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  if (!projectId || !executedBy || !expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'projectId, expectedIdempotencyKey, and executedBy are required',
      'GRAPH_RUNTIME_INVALID_INPUT',
    )
  }

  const existingEvent = await findCheckpointResumeCheckpointRestoreAuditEvent(projectId, expectedIdempotencyKey)
  if (existingEvent) {
    const decision = await findCheckpointResumeCheckpointRestoreDecision(projectId, expectedIdempotencyKey)
    return CheckpointResumeCheckpointRestoreResultSchema.parse({
      id: `crcr_${existingEvent.id}`,
      projectId,
      status: 'already_applied',
      adapterGateId: stringPayload(existingEvent.payload, 'adapterGateId') ?? `crcra_${projectId}`,
      restoreVerificationId: stringPayload(existingEvent.payload, 'restoreVerificationId') ?? `crrpv_${projectId}`,
      checkpointId: stringPayload(existingEvent.payload, 'checkpointId') ?? decision?.checkpointId ?? 'unknown_checkpoint',
      restoreRecoveryDecisionId: decision?.id ?? stringPayload(existingEvent.payload, 'restoreRecoveryDecisionId') ?? 'unknown_restore_decision',
      sourceRecoveryDecisionId: stringPayload(existingEvent.payload, 'sourceRecoveryDecisionId') ?? 'unknown_source_decision',
      resumeApprovalId: stringPayload(existingEvent.payload, 'resumeApprovalId') ?? 'unknown_resume_approval',
      preRestoreCheckpointId: stringPayload(existingEvent.payload, 'preRestoreCheckpointId'),
      auditEventId: existingEvent.id,
      outboxId: null,
      idempotencyKey: expectedIdempotencyKey,
      restoredProjection: restoredProjectionFromPayload(existingEvent.payload),
      executedWrites: 0,
      writeOrder: checkpointRestoreWriteOrder(),
      forbiddenRuntimeActions: checkpointRestoreForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_adapter_projection_only_no_runner_dispatch',
      evidence: [{ kind: 'handoff', id: existingEvent.id, label: CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT }],
      executedAt: Date.now(),
    })
  }

  const gate = await getCheckpointResumeCheckpointRestoreAdapterGate({
    projectId,
    approvalId: input.approvalId?.trim() || null,
  })
  if (gate.status !== 'ready') {
    throw new GraphRuntimeGateServiceError(
      gate.blockedReasons[0] ?? 'Checkpoint restore adapter gate is not ready',
      'GRAPH_RUNTIME_CHECKPOINT_RESTORE_NOT_EXECUTABLE',
    )
  }
  if (!gate.checkpointId || !gate.restoreRecoveryDecisionId || !gate.sourceRecoveryDecisionId || !gate.resumeApprovalId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore adapter gate is missing required fields',
      'GRAPH_RUNTIME_CHECKPOINT_RESTORE_NOT_EXECUTABLE',
    )
  }
  const idempotencyKey = checkpointRestoreIdempotencyKey(gate)
  if (idempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_CHECKPOINT_RESTORE_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_CHECKPOINT_RESTORE_IDEMPOTENCY_CONFLICT',
    )
  }

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, `checkpoint.resume.checkpoint_restore:${idempotencyKey}`),
      ))
      .get()
    if (duplicateEvent) {
      const decision = findCheckpointResumeCheckpointRestoreDecisionTx(tx, projectId, idempotencyKey)
      return CheckpointResumeCheckpointRestoreResultSchema.parse({
        id: `crcr_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        adapterGateId: gate.id,
        restoreVerificationId: gate.restoreVerificationId,
        checkpointId: gate.checkpointId,
        restoreRecoveryDecisionId: decision?.id ?? gate.restoreRecoveryDecisionId,
        sourceRecoveryDecisionId: gate.sourceRecoveryDecisionId,
        resumeApprovalId: gate.resumeApprovalId,
        preRestoreCheckpointId: gate.checkpointId,
        auditEventId: duplicateEvent.id,
        outboxId: null,
        idempotencyKey,
        restoredProjection: gate.restoredProjection,
        executedWrites: 0,
        writeOrder: checkpointRestoreWriteOrder(),
        forbiddenRuntimeActions: checkpointRestoreForbiddenRuntimeActions(),
        executionPolicy: 'checkpoint_restore_adapter_projection_only_no_runner_dispatch',
        evidence: gate.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const recoveryDecisionId = newProjectRecoveryDecisionId()
    const reason = input.reason?.trim() || `Checkpoint restore projection applied for gate ${gate.id}.`
    tx.insert(schema.projectRecoveryDecisions).values({
      id: recoveryDecisionId,
      projectId,
      checkpointId: gate.checkpointId,
      action: 'checkpoint_resume',
      status: 'applied',
      actorId: executedBy,
      reason,
      payload: {
        checkpointRestoreApplied: true,
        adapterGateId: gate.id,
        restoreVerificationId: gate.restoreVerificationId,
        restoreRecoveryDecisionId: gate.restoreRecoveryDecisionId,
        sourceRecoveryDecisionId: gate.sourceRecoveryDecisionId,
        resumeApprovalId: gate.resumeApprovalId,
        checkpointId: gate.checkpointId,
        preRestoreCheckpointId: gate.checkpointId,
        idempotencyKey,
        restoredProjection: gate.restoredProjection,
        executionPolicy: 'checkpoint_restore_adapter_projection_only_no_runner_dispatch',
      },
      createdAt: now,
    }).run()

    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT,
      recoveryDecisionId,
      adapterGateId: gate.id,
      restoreVerificationId: gate.restoreVerificationId,
      restoreRecoveryDecisionId: gate.restoreRecoveryDecisionId,
      sourceRecoveryDecisionId: gate.sourceRecoveryDecisionId,
      resumeApprovalId: gate.resumeApprovalId,
      checkpointId: gate.checkpointId,
      preRestoreCheckpointId: gate.checkpointId,
      idempotencyKey,
      restoredProjection: gate.restoredProjection,
      reason,
      forbiddenRuntimeActions: checkpointRestoreForbiddenRuntimeActions(),
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: `checkpoint.resume.checkpoint_restore:${idempotencyKey}`,
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore audit event was not created',
        'GRAPH_RUNTIME_CHECKPOINT_RESTORE_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreResultSchema.parse({
      id: `crcr_${recoveryDecisionId}`,
      projectId,
      status: 'executed',
      adapterGateId: gate.id,
      restoreVerificationId: gate.restoreVerificationId,
      checkpointId: gate.checkpointId,
      restoreRecoveryDecisionId: recoveryDecisionId,
      sourceRecoveryDecisionId: gate.sourceRecoveryDecisionId,
      resumeApprovalId: gate.resumeApprovalId,
      preRestoreCheckpointId: gate.checkpointId,
      auditEventId: auditEvent.id,
      outboxId,
      idempotencyKey,
      restoredProjection: gate.restoredProjection,
      executedWrites: 3,
      writeOrder: checkpointRestoreWriteOrder(),
      forbiddenRuntimeActions: checkpointRestoreForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_adapter_projection_only_no_runner_dispatch',
      evidence: [
        ...gate.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeCheckpointRestorePostAdapterVerification(
  input: GetCheckpointResumeCheckpointRestorePostAdapterVerificationInput,
): Promise<CheckpointResumeCheckpointRestorePostAdapterVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const decisions = await db.query.projectRecoveryDecisions.findMany({
    where: and(
      eq(schema.projectRecoveryDecisions.projectId, projectId),
      eq(schema.projectRecoveryDecisions.action, 'checkpoint_resume'),
    ),
    orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
  })
  const decision = findCheckpointRestoreAppliedDecisionForVerification(decisions, approvalId)
  const idempotencyKey = stringPayload(decision?.payload, 'idempotencyKey')
  const auditEvent = idempotencyKey
    ? await findCheckpointResumeCheckpointRestoreAuditEvent(projectId, idempotencyKey)
    : null
  const outbox = auditEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, auditEvent.id) }).then((row) => row ?? null)
    : null

  return buildCheckpointResumeCheckpointRestorePostAdapterVerification({
    projectId,
    decision,
    auditEvent,
    outbox,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeReadinessInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeReadiness> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new GraphRuntimeGateServiceError(`Project not found: ${projectId}`, 'GRAPH_RUNTIME_PROJECT_NOT_FOUND')
  }
  const [verification, approvals, tasks, workerLeases] = await Promise.all([
    getCheckpointResumeCheckpointRestorePostAdapterVerification({ projectId, approvalId }),
    db.query.projectApprovals.findMany({
      where: eq(schema.projectApprovals.projectId, projectId),
      orderBy: [desc(schema.projectApprovals.createdAt)],
    }),
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
      orderBy: [desc(schema.projectTasks.updatedAt)],
    }),
    db.query.workerLeases.findMany({
      where: eq(schema.workerLeases.projectId, projectId),
      orderBy: [desc(schema.workerLeases.createdAt)],
    }),
  ])
  const resumeApproval = verification.resumeApprovalId
    ? approvals.find((approval) => approval.id === verification.resumeApprovalId) ?? null
    : null

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeReadiness({
    projectId,
    verification,
    resumeApproval,
    tasks,
    workerLeases,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlanInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan> {
  const readiness = await getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness(input)
  return buildCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan(readiness)
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeDryRunInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeDryRun> {
  const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan(input)
  const duplicateEvent = plan.idempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, plan.projectId),
          eq(schema.projectEvents.idempotencyKey, checkpointRestoreRuntimeResumeEventIdempotencyKey(plan.idempotencyKey)),
        ),
      }).then((row) => row ?? null)
    : null
  return buildCheckpointResumeCheckpointRestoreRuntimeResumeDryRun({
    plan,
    duplicateEvent,
  })
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeMutationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeMutationResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  if (!projectId || !executedBy || !expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'projectId, expectedIdempotencyKey, and executedBy are required',
      'GRAPH_RUNTIME_INVALID_INPUT',
    )
  }

  const existingEvent = await findCheckpointRestoreRuntimeResumeAuditEvent(projectId, expectedIdempotencyKey)
  if (existingEvent) {
    return CheckpointResumeCheckpointRestoreRuntimeResumeMutationResultSchema.parse({
      id: `crcrm_${existingEvent.id}`,
      projectId,
      status: 'already_applied',
      runtimeDryRunId: stringPayload(existingEvent.payload, 'runtimeDryRunId') ?? `crcrd_${projectId}`,
      runtimeExecutionPlanId: stringPayload(existingEvent.payload, 'runtimeExecutionPlanId') ?? `crcrep_${projectId}`,
      idempotencyKey: expectedIdempotencyKey,
      checkpointRestoreDecisionId: stringPayload(existingEvent.payload, 'checkpointRestoreDecisionId') ?? 'unknown_checkpoint_restore_decision',
      resumeApprovalId: stringPayload(existingEvent.payload, 'resumeApprovalId') ?? 'unknown_resume_approval',
      checkpointId: stringPayload(existingEvent.payload, 'checkpointId') ?? 'unknown_checkpoint',
      auditEventId: existingEvent.id,
      outboxId: null,
      executedWrites: 0,
      writeOrder: runtimeResumeMutationWriteOrder(),
      forbiddenRuntimeActions: checkpointRestoreRuntimeForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_mutation_adapter_planned_only_no_runner_dispatch',
      evidence: [{ kind: 'handoff', id: existingEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT }],
      executedAt: Date.now(),
    })
  }

  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun({
    projectId,
    approvalId: input.approvalId?.trim() || null,
  })
  if (dryRun.status !== 'ready') {
    throw new GraphRuntimeGateServiceError(
      dryRun.blockedReasons[0] ?? 'Checkpoint restore runtime resume dry-run is not ready',
      'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (!dryRun.idempotencyKey || !dryRun.checkpointRestoreDecisionId || !dryRun.resumeApprovalId || !dryRun.checkpointId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime resume dry-run is missing required mutation fields',
      'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (dryRun.idempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_IDEMPOTENCY_CONFLICT',
    )
  }
  const runtimeIdempotencyKey = dryRun.idempotencyKey

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, checkpointRestoreRuntimeResumeEventIdempotencyKey(runtimeIdempotencyKey)),
      ))
      .get()
    if (duplicateEvent) {
      return CheckpointResumeCheckpointRestoreRuntimeResumeMutationResultSchema.parse({
        id: `crcrm_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        runtimeDryRunId: dryRun.id,
        runtimeExecutionPlanId: dryRun.runtimeExecutionPlanId,
        idempotencyKey: runtimeIdempotencyKey,
        checkpointRestoreDecisionId: dryRun.checkpointRestoreDecisionId,
        resumeApprovalId: dryRun.resumeApprovalId,
        checkpointId: dryRun.checkpointId,
        auditEventId: duplicateEvent.id,
        outboxId: null,
        executedWrites: 0,
        writeOrder: runtimeResumeMutationWriteOrder(),
        forbiddenRuntimeActions: checkpointRestoreRuntimeForbiddenRuntimeActions(),
        executionPolicy: 'checkpoint_restore_runtime_resume_mutation_adapter_planned_only_no_runner_dispatch',
        evidence: dryRun.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const reason = input.reason?.trim() || `Checkpoint restore runtime resume planned for dry-run ${dryRun.id}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT,
      runtimeDryRunId: dryRun.id,
      runtimeExecutionPlanId: dryRun.runtimeExecutionPlanId,
      checkpointRestoreDecisionId: dryRun.checkpointRestoreDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId,
      checkpointId: dryRun.checkpointId,
      idempotencyKey: runtimeIdempotencyKey,
      reason,
      expectedWrites: dryRun.expectedWrites,
      forbiddenRuntimeActions: checkpointRestoreRuntimeForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_mutation_adapter_planned_only_no_runner_dispatch',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: checkpointRestoreRuntimeResumeEventIdempotencyKey(runtimeIdempotencyKey),
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime resume planned audit event was not created',
        'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeMutationResultSchema.parse({
      id: `crcrm_${auditEvent.id}`,
      projectId,
      status: 'executed',
      runtimeDryRunId: dryRun.id,
      runtimeExecutionPlanId: dryRun.runtimeExecutionPlanId,
      idempotencyKey: runtimeIdempotencyKey,
      checkpointRestoreDecisionId: dryRun.checkpointRestoreDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId,
      checkpointId: dryRun.checkpointId,
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: runtimeResumeMutationWriteOrder(),
      forbiddenRuntimeActions: checkpointRestoreRuntimeForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_mutation_adapter_planned_only_no_runner_dispatch',
      evidence: [
        ...dryRun.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan({ projectId, approvalId })
  const auditEvent = plan.idempotencyKey
    ? await findCheckpointRestoreRuntimeResumeAuditEvent(projectId, plan.idempotencyKey)
    : null
  const outbox = auditEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, auditEvent.id) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeMutationStatus'] = auditEvent ? 'executed' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification({
    projectId,
    plan,
    auditEvent,
    outbox,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGateInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate> {
  const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification(input)
  return buildCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate(verification)
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRunInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const executionGate = await getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate(input)
  const dispatchIdempotencyKey = executionGate.idempotencyKey
    ? checkpointRestoreRuntimeResumeDispatchIdempotencyKey(executionGate.idempotencyKey)
    : null
  const [tasks, workerLeases, duplicateDispatchEvent] = await Promise.all([
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
      orderBy: [desc(schema.projectTasks.updatedAt)],
    }),
    db.query.workerLeases.findMany({
      where: eq(schema.workerLeases.projectId, projectId),
      orderBy: [desc(schema.workerLeases.createdAt)],
    }),
    dispatchIdempotencyKey
      ? db.query.projectEvents.findFirst({
          where: and(
            eq(schema.projectEvents.projectId, projectId),
            eq(schema.projectEvents.idempotencyKey, dispatchIdempotencyKey),
          ),
        }).then((row) => row ?? null)
      : Promise.resolve(null),
  ])

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun({
    executionGate,
    tasks,
    workerLeases,
    duplicateDispatchEvent,
  })
}

export async function requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval(
  input: RequestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalInput,
): Promise<{ approval: CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord; created: boolean }> {
  const projectId = input.projectId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!projectId || !requestedBy) {
    throw new GraphRuntimeGateServiceError('projectId and requestedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun({
    projectId,
    approvalId: input.approvalId,
  })
  if (
    dryRun.status !== 'ready' ||
    !dryRun.dispatchIdempotencyKey ||
    !dryRun.runtimeExecutionPlanId ||
    !dryRun.checkpointRestoreDecisionId ||
    !dryRun.resumeApprovalId ||
    !dryRun.checkpointId
  ) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime resume dispatch approval requires a ready dispatch dry-run.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_DRY_RUN_BLOCKED',
    )
  }

  const existing = (await listCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecords(projectId))
    .find((record) => record.dispatchDryRunId === dryRun.id)
  if (existing) return { approval: existing, created: false }

  const reason = input.reason?.trim() || null
  const approval = await createProjectApproval({
    projectId,
    taskId: null,
    riskLevel: 'high',
    request: {
      kind: CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_APPROVAL_KIND,
      dispatchDryRunId: dryRun.id,
      dispatchDryRunStatus: dryRun.status,
      dispatchIdempotencyKey: dryRun.dispatchIdempotencyKey,
      runtimeExecutionPlanId: dryRun.runtimeExecutionPlanId,
      checkpointRestoreDecisionId: dryRun.checkpointRestoreDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId,
      checkpointId: dryRun.checkpointId,
      requestedBy,
      reason,
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_approval_only_no_runner_dispatch',
      forbiddenRuntimeActions: [
        'agentrunner_dispatch',
        'runner_queue_mutation',
        'task_lease_mutation',
        'worker_lease_mutation',
        'project_event_dispatch_write',
        'langgraph_adapter',
        'node_retry',
        'automatic_funds_transfer',
        'remote_runner_execution',
      ],
    },
  })

  return { approval: approvalToCheckpointRestoreRuntimeDispatchApprovalRecord(approval)!, created: true }
}

export async function listCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecords(
  projectId: string,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [asc(schema.projectApprovals.createdAt)],
  })
  return approvals
    .map(approvalToCheckpointRestoreRuntimeDispatchApprovalRecord)
    .filter((record): record is CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord => record !== null)
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  if (!projectId || !executedBy || !expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'projectId, expectedIdempotencyKey, and executedBy are required',
      'GRAPH_RUNTIME_INVALID_INPUT',
    )
  }

  const existingEvent = await findCheckpointRestoreRuntimeResumeDispatchEvent(projectId, expectedIdempotencyKey)
  if (existingEvent) {
    return CheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationResultSchema.parse({
      id: `crcrdm_${existingEvent.id}`,
      projectId,
      status: 'already_applied',
      dispatchApprovalId: stringPayload(existingEvent.payload, 'dispatchApprovalId') ?? 'unknown_dispatch_approval',
      dispatchApprovalStatus: 'APPROVED',
      dispatchApprovalVersion: numberPayload(existingEvent.payload, 'dispatchApprovalVersion') ?? 1,
      dispatchDryRunId: stringPayload(existingEvent.payload, 'dispatchDryRunId') ?? `crcrdd_${projectId}`,
      dispatchIdempotencyKey: expectedIdempotencyKey,
      runtimeExecutionPlanId: stringPayload(existingEvent.payload, 'runtimeExecutionPlanId') ?? 'unknown_runtime_execution_plan',
      checkpointRestoreDecisionId: stringPayload(existingEvent.payload, 'checkpointRestoreDecisionId') ?? 'unknown_checkpoint_restore_decision',
      resumeApprovalId: stringPayload(existingEvent.payload, 'resumeApprovalId') ?? 'unknown_resume_approval',
      checkpointId: stringPayload(existingEvent.payload, 'checkpointId') ?? 'unknown_checkpoint',
      auditEventId: existingEvent.id,
      outboxId: null,
      executedWrites: 0,
      writeOrder: dispatchMutationWriteOrder(),
      killSwitchRequired: true,
      forbiddenRuntimeActions: checkpointRestoreRuntimeDispatchForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch',
      evidence: [{ kind: 'handoff', id: existingEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT }],
      executedAt: Date.now(),
    })
  }

  const approvals = await listCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecords(projectId)
  const requestedApprovalId = input.dispatchApprovalId?.trim() || null
  const dispatchApproval = requestedApprovalId
    ? approvals.find((record) => record.approvalId === requestedApprovalId) ?? null
    : [...approvals].reverse().find((record) => record.approvalStatus === 'APPROVED') ?? approvals.at(-1) ?? null
  if (!dispatchApproval || dispatchApproval.approvalStatus !== 'APPROVED') {
    throw new GraphRuntimeGateServiceError(
      dispatchApproval
        ? `Checkpoint restore runtime dispatch approval is ${dispatchApproval.approvalStatus}, not APPROVED.`
        : 'Checkpoint restore runtime dispatch mutation requires an approved dispatch approval.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (dispatchApproval.dispatchIdempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT',
    )
  }

  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun({
    projectId,
    approvalId: dispatchApproval.resumeApprovalId,
  })
  if (dryRun.status !== 'ready' || dryRun.dispatchIdempotencyKey !== dispatchApproval.dispatchIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      dryRun.blockedReasons[0] ?? 'Checkpoint restore runtime resume dispatch dry-run is not ready.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_NOT_EXECUTABLE',
    )
  }

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
      ))
      .get()
    if (duplicateEvent) {
      return CheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationResultSchema.parse({
        id: `crcrdm_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        dispatchApprovalId: dispatchApproval.approvalId,
        dispatchApprovalStatus: dispatchApproval.approvalStatus,
        dispatchApprovalVersion: dispatchApproval.approvalVersion,
        dispatchDryRunId: dryRun.id,
        dispatchIdempotencyKey: expectedIdempotencyKey,
        runtimeExecutionPlanId: dryRun.runtimeExecutionPlanId,
        checkpointRestoreDecisionId: dryRun.checkpointRestoreDecisionId,
        resumeApprovalId: dryRun.resumeApprovalId,
        checkpointId: dryRun.checkpointId,
        auditEventId: duplicateEvent.id,
        outboxId: null,
        executedWrites: 0,
        writeOrder: dispatchMutationWriteOrder(),
        killSwitchRequired: true,
        forbiddenRuntimeActions: checkpointRestoreRuntimeDispatchForbiddenRuntimeActions(),
        executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch',
        evidence: dryRun.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const reason = input.reason?.trim() || `Checkpoint restore runtime resume dispatch requested for dry-run ${dryRun.id}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT,
      dispatchApprovalId: dispatchApproval.approvalId,
      dispatchApprovalVersion: dispatchApproval.approvalVersion,
      dispatchDryRunId: dryRun.id,
      dispatchIdempotencyKey: expectedIdempotencyKey,
      runtimeExecutionPlanId: dryRun.runtimeExecutionPlanId,
      checkpointRestoreDecisionId: dryRun.checkpointRestoreDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId,
      checkpointId: dryRun.checkpointId,
      reason,
      killSwitchRequired: true,
      dispatchMode: 'intent_only_no_runner_dispatch',
      expectedEffects: dryRun.expectedEffects,
      forbiddenRuntimeActions: checkpointRestoreRuntimeDispatchForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: expectedIdempotencyKey,
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime resume dispatch requested audit event was not created',
        'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationResultSchema.parse({
      id: `crcrdm_${auditEvent.id}`,
      projectId,
      status: 'executed',
      dispatchApprovalId: dispatchApproval.approvalId,
      dispatchApprovalStatus: dispatchApproval.approvalStatus,
      dispatchApprovalVersion: dispatchApproval.approvalVersion,
      dispatchDryRunId: dryRun.id,
      dispatchIdempotencyKey: expectedIdempotencyKey,
      runtimeExecutionPlanId: dryRun.runtimeExecutionPlanId,
      checkpointRestoreDecisionId: dryRun.checkpointRestoreDecisionId,
      resumeApprovalId: dryRun.resumeApprovalId,
      checkpointId: dryRun.checkpointId,
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: dispatchMutationWriteOrder(),
      killSwitchRequired: true,
      forbiddenRuntimeActions: checkpointRestoreRuntimeDispatchForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch',
      evidence: [
        ...dryRun.evidence,
        { kind: 'approval', id: dispatchApproval.approvalId, label: 'Dispatch approval' },
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun({ projectId, approvalId })
  const dispatchEvent = dryRun.dispatchIdempotencyKey
    ? await findCheckpointRestoreRuntimeResumeDispatchEvent(projectId, dryRun.dispatchIdempotencyKey)
    : null
  const outbox = dispatchEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, dispatchEvent.id) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus'] = dispatchEvent ? 'executed' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification({
    dryRun,
    dispatchEvent,
    outbox,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGateInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const approvalId = input.approvalId?.trim() || null
  const [verification, project] = await Promise.all([
    getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification({ projectId, approvalId }),
    db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) }),
  ])
  if (!project) {
    throw new GraphRuntimeGateServiceError(`Project not found: ${projectId}`, 'GRAPH_RUNTIME_PROJECT_NOT_FOUND')
  }
  const conversationId = project.primaryConversationId
  const conversation = conversationId
    ? await db.query.conversations.findFirst({ where: eq(schema.conversations.id, conversationId) }).then((row) => row ?? null)
    : null
  const triggerMessage = conversationId
    ? await db.query.messages.findFirst({
        where: and(
          eq(schema.messages.conversationId, conversationId),
          eq(schema.messages.role, 'user'),
        ),
        orderBy: [desc(schema.messages.createdAt)],
      }).then((row) => row ?? null)
    : null
  const workspace = conversationId
    ? await db.query.workspaces.findFirst({ where: eq(schema.workspaces.conversationId, conversationId) }).then((row) => row ?? null)
    : null
  const agentId = conversation?.agentIds.find((candidate) => Boolean(candidate)) ?? null

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate({
    verification,
    project,
    conversationId,
    workspaceId: workspace?.id ?? null,
    triggerMessageId: triggerMessage?.id ?? null,
    agentId,
  })
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationResult> {
  const projectId = input.projectId.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  const executedBy = input.executedBy.trim()
  if (!projectId || !expectedIdempotencyKey || !executedBy) {
    throw new GraphRuntimeGateServiceError('projectId, expectedIdempotencyKey, and executedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  if (input.confirmRunnerDispatch !== true) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime resume runner dispatch mutation requires confirmRunnerDispatch=true.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE',
    )
  }

  const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate({
    projectId,
    approvalId: input.approvalId,
  })
  if (gate.status !== 'ready' || !gate.candidateRunArgs || !gate.dispatchAuditEventId || !gate.dispatchOutboxId) {
    throw new GraphRuntimeGateServiceError(
      gate.blockedReasons[0] ?? 'Checkpoint restore runtime runner dispatch gate is not ready.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE',
    )
  }
  const requiredLineage = [
    gate.checkpointRestoreDecisionId,
    gate.runtimeExecutionPlanId,
    gate.resumeApprovalId,
    gate.checkpointId,
    gate.conversationId,
    gate.workspaceId,
    gate.triggerMessageId,
    gate.agentId,
  ]
  if (requiredLineage.some((value) => !value)) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime runner dispatch mutation requires complete gate lineage.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE',
    )
  }

  const runnerDispatchIdempotencyKey = checkpointRestoreRuntimeResumeRunnerDispatchIdempotencyKey(gate)
  if (runnerDispatchIdempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT',
    )
  }

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
      ))
      .get()
    if (duplicateEvent) {
      return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationResultSchema.parse({
        id: `crcrrdm_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        runnerDispatchGateId: gate.id,
        runnerDispatchGateStatus: 'ready',
        runnerDispatchIdempotencyKey: expectedIdempotencyKey,
        dispatchAuditEventId: gate.dispatchAuditEventId,
        dispatchOutboxId: gate.dispatchOutboxId,
        checkpointRestoreDecisionId: gate.checkpointRestoreDecisionId,
        runtimeExecutionPlanId: gate.runtimeExecutionPlanId,
        resumeApprovalId: gate.resumeApprovalId,
        checkpointId: gate.checkpointId,
        conversationId: gate.conversationId,
        workspaceId: gate.workspaceId,
        triggerMessageId: gate.triggerMessageId,
        agentId: gate.agentId,
        candidateRunArgs: gate.candidateRunArgs,
        auditEventId: duplicateEvent.id,
        outboxId: null,
        executedWrites: 0,
        writeOrder: runnerDispatchMutationWriteOrder(),
        killSwitchConfirmed: true,
        runnerDispatchExecutionMode: 'record_runner_dispatch_request_only_no_agentrunner_call',
        forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerDispatchMutationForbiddenRuntimeActions(),
        executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_mutation_request_only_no_agentrunner_call',
        evidence: gate.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const reason = input.reason?.trim() || `Checkpoint restore runtime resume runner dispatch requested for gate ${gate.id}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT,
      runnerDispatchGateId: gate.id,
      runnerDispatchIdempotencyKey: expectedIdempotencyKey,
      dispatchAuditEventId: gate.dispatchAuditEventId,
      dispatchOutboxId: gate.dispatchOutboxId,
      checkpointRestoreDecisionId: gate.checkpointRestoreDecisionId,
      runtimeExecutionPlanId: gate.runtimeExecutionPlanId,
      resumeApprovalId: gate.resumeApprovalId,
      checkpointId: gate.checkpointId,
      conversationId: gate.conversationId,
      workspaceId: gate.workspaceId,
      triggerMessageId: gate.triggerMessageId,
      agentId: gate.agentId,
      candidateRunArgs: gate.candidateRunArgs,
      reason,
      killSwitchConfirmed: true,
      runnerDispatchExecutionMode: 'record_runner_dispatch_request_only_no_agentrunner_call',
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerDispatchMutationForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_mutation_request_only_no_agentrunner_call',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: expectedIdempotencyKey,
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner dispatch requested audit event was not created',
        'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationResultSchema.parse({
      id: `crcrrdm_${auditEvent.id}`,
      projectId,
      status: 'executed',
      runnerDispatchGateId: gate.id,
      runnerDispatchGateStatus: 'ready',
      runnerDispatchIdempotencyKey: expectedIdempotencyKey,
      dispatchAuditEventId: gate.dispatchAuditEventId,
      dispatchOutboxId: gate.dispatchOutboxId,
      checkpointRestoreDecisionId: gate.checkpointRestoreDecisionId,
      runtimeExecutionPlanId: gate.runtimeExecutionPlanId,
      resumeApprovalId: gate.resumeApprovalId,
      checkpointId: gate.checkpointId,
      conversationId: gate.conversationId,
      workspaceId: gate.workspaceId,
      triggerMessageId: gate.triggerMessageId,
      agentId: gate.agentId,
      candidateRunArgs: gate.candidateRunArgs,
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: runnerDispatchMutationWriteOrder(),
      killSwitchConfirmed: true,
      runnerDispatchExecutionMode: 'record_runner_dispatch_request_only_no_agentrunner_call',
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerDispatchMutationForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_mutation_request_only_no_agentrunner_call',
      evidence: [
        ...gate.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT },
        { kind: 'event', id: outboxId, label: 'Runtime resume runner dispatch outbox' },
      ],
      executedAt: now,
    })
  })
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterResult> {
  const projectId = input.projectId.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  const executedBy = input.executedBy.trim()
  if (!projectId || !expectedIdempotencyKey || !executedBy) {
    throw new GraphRuntimeGateServiceError('projectId, expectedIdempotencyKey, and executedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  if (input.confirmRunnerExecution !== true) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime runner dispatch execution adapter requires confirmRunnerExecution=true.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE',
    )
  }

  const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate({
    projectId,
    approvalId: input.approvalId,
  })
  if (gate.status !== 'ready' || !gate.candidateRunArgs) {
    throw new GraphRuntimeGateServiceError(
      gate.blockedReasons[0] ?? 'Checkpoint restore runtime runner dispatch gate is not ready.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE',
    )
  }
  const requestIdempotencyKey = checkpointRestoreRuntimeResumeRunnerDispatchIdempotencyKey(gate)
  const requestEvent = await findCheckpointRestoreRuntimeResumeRunnerDispatchEvent(projectId, requestIdempotencyKey)
  if (!requestEvent) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime runner dispatch request evidence is required before execution.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE',
    )
  }
  const requestOutbox = await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, requestEvent.id) }).then((row) => row ?? null)
  const requestPayload = requestEvent.payload
  const candidateRunArgs = readRunnerDispatchCandidateRunArgs(requestPayload) ?? gate.candidateRunArgs
  const executionIdempotencyKey = checkpointRestoreRuntimeResumeRunnerExecutionIdempotencyKey(requestIdempotencyKey)
  if (executionIdempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_IDEMPOTENCY_CONFLICT',
    )
  }

  const duplicateEvent = await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
    ),
  }).then((row) => row ?? null)
  if (duplicateEvent) {
    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterResultSchema.parse({
      id: `crcrrdea_${duplicateEvent.id}`,
      projectId,
      status: 'already_applied',
      runnerDispatchRequestAuditEventId: requestEvent.id,
      runnerDispatchRequestOutboxId: requestOutbox?.id ?? null,
      runnerDispatchExecutionIdempotencyKey: expectedIdempotencyKey,
      runnerDispatchRequestIdempotencyKey: requestIdempotencyKey,
      checkpointRestoreDecisionId: stringPayload(requestPayload, 'checkpointRestoreDecisionId') ?? gate.checkpointRestoreDecisionId,
      runtimeExecutionPlanId: stringPayload(requestPayload, 'runtimeExecutionPlanId') ?? gate.runtimeExecutionPlanId,
      resumeApprovalId: stringPayload(requestPayload, 'resumeApprovalId') ?? gate.resumeApprovalId,
      checkpointId: stringPayload(requestPayload, 'checkpointId') ?? gate.checkpointId,
      conversationId: candidateRunArgs.conversationId,
      workspaceId: stringPayload(requestPayload, 'workspaceId') ?? gate.workspaceId,
      triggerMessageId: candidateRunArgs.triggerMessageId,
      agentId: candidateRunArgs.agentId,
      runId: stringPayload(duplicateEvent.payload, 'runId') ?? 'unknown_runner_run',
      runnerDispatchExecutionMode: 'call_agentrunner_run',
      candidateRunArgs,
      auditEventId: duplicateEvent.id,
      outboxId: null,
      executedWrites: 0,
      writeOrder: runnerDispatchExecutionAdapterWriteOrder(),
      killSwitchConfirmed: true,
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerDispatchExecutionForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_execution_adapter_agentrunner_run_only',
      evidence: [
        { kind: 'handoff', id: requestEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT },
        { kind: 'run', id: stringPayload(duplicateEvent.payload, 'runId') ?? 'unknown_runner_run', label: 'AgentRunner run' },
      ],
      executedAt: Date.now(),
    })
  }

  const executor = input.runnerExecutor ?? defaultRunnerDispatchExecutor
  const { runId } = await executor(candidateRunArgs)
  if (!runId) {
    throw new GraphRuntimeGateServiceError(
      'AgentRunner execution adapter did not return a runId.',
      'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE',
    )
  }

  return db.transaction((tx) => {
    const now = Date.now()
    const reason = input.reason?.trim() || `Checkpoint restore runtime runner execution started for request ${requestEvent.id}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT,
      runnerDispatchRequestAuditEventId: requestEvent.id,
      runnerDispatchRequestOutboxId: requestOutbox?.id ?? null,
      runnerDispatchExecutionIdempotencyKey: expectedIdempotencyKey,
      runnerDispatchRequestIdempotencyKey: requestIdempotencyKey,
      checkpointRestoreDecisionId: stringPayload(requestPayload, 'checkpointRestoreDecisionId') ?? gate.checkpointRestoreDecisionId,
      runtimeExecutionPlanId: stringPayload(requestPayload, 'runtimeExecutionPlanId') ?? gate.runtimeExecutionPlanId,
      resumeApprovalId: stringPayload(requestPayload, 'resumeApprovalId') ?? gate.resumeApprovalId,
      checkpointId: stringPayload(requestPayload, 'checkpointId') ?? gate.checkpointId,
      conversationId: candidateRunArgs.conversationId,
      workspaceId: stringPayload(requestPayload, 'workspaceId') ?? gate.workspaceId,
      triggerMessageId: candidateRunArgs.triggerMessageId,
      agentId: candidateRunArgs.agentId,
      runId,
      candidateRunArgs,
      reason,
      killSwitchConfirmed: true,
      runnerDispatchExecutionMode: 'call_agentrunner_run',
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerDispatchExecutionForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_execution_adapter_agentrunner_run_only',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: expectedIdempotencyKey,
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner execution audit event was not created',
        'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterResultSchema.parse({
      id: `crcrrdea_${auditEvent.id}`,
      projectId,
      status: 'executed',
      runnerDispatchRequestAuditEventId: requestEvent.id,
      runnerDispatchRequestOutboxId: requestOutbox?.id ?? null,
      runnerDispatchExecutionIdempotencyKey: expectedIdempotencyKey,
      runnerDispatchRequestIdempotencyKey: requestIdempotencyKey,
      checkpointRestoreDecisionId: auditPayload.checkpointRestoreDecisionId,
      runtimeExecutionPlanId: auditPayload.runtimeExecutionPlanId,
      resumeApprovalId: auditPayload.resumeApprovalId,
      checkpointId: auditPayload.checkpointId,
      conversationId: candidateRunArgs.conversationId,
      workspaceId: auditPayload.workspaceId,
      triggerMessageId: candidateRunArgs.triggerMessageId,
      agentId: candidateRunArgs.agentId,
      runId,
      runnerDispatchExecutionMode: 'call_agentrunner_run',
      candidateRunArgs,
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: runnerDispatchExecutionAdapterWriteOrder(),
      killSwitchConfirmed: true,
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerDispatchExecutionForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_execution_adapter_agentrunner_run_only',
      evidence: [
        { kind: 'handoff', id: requestEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT },
        { kind: 'run', id: runId, label: 'AgentRunner run' },
        { kind: 'event', id: outboxId, label: 'Runtime resume runner execution outbox' },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate({
    projectId,
    approvalId: input.approvalId,
  })
  const requestIdempotencyKey = gate.status === 'ready'
    ? checkpointRestoreRuntimeResumeRunnerDispatchIdempotencyKey(gate)
    : null
  const requestEvent = requestIdempotencyKey
    ? await findCheckpointRestoreRuntimeResumeRunnerDispatchEvent(projectId, requestIdempotencyKey)
    : null
  const executionIdempotencyKey = requestIdempotencyKey
    ? checkpointRestoreRuntimeResumeRunnerExecutionIdempotencyKey(requestIdempotencyKey)
    : null
  const executionEvent = executionIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, executionIdempotencyKey),
        ),
      }).then((row) => row ?? null)
    : null
  const outbox = executionEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, executionEvent.id) }).then((row) => row ?? null)
    : null
  const runId = stringPayload(executionEvent?.payload, 'runId')
  const agentRun = runId
    ? await db.query.agentRuns.findFirst({ where: eq(schema.agentRuns.id, runId) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus'] = executionEvent ? 'executed' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification({
    gate,
    requestEvent,
    executionEvent,
    outbox,
    agentRun,
    graphProjectionStatus,
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification(input: {
  gate: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate
  requestEvent: ProjectEventRow | null
  executionEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  agentRun: AgentRunRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification {
  const payload = input.executionEvent?.payload
  const runnerDispatchRequestAuditEventId = stringPayload(payload, 'runnerDispatchRequestAuditEventId')
  const runnerDispatchRequestOutboxId = stringPayload(payload, 'runnerDispatchRequestOutboxId')
  const runnerDispatchExecutionIdempotencyKey = stringPayload(payload, 'runnerDispatchExecutionIdempotencyKey')
  const runnerDispatchRequestIdempotencyKey = stringPayload(payload, 'runnerDispatchRequestIdempotencyKey')
  const checkpointRestoreDecisionId = stringPayload(payload, 'checkpointRestoreDecisionId')
  const runtimeExecutionPlanId = stringPayload(payload, 'runtimeExecutionPlanId')
  const resumeApprovalId = stringPayload(payload, 'resumeApprovalId')
  const checkpointId = stringPayload(payload, 'checkpointId')
  const conversationId = stringPayload(payload, 'conversationId')
  const workspaceId = stringPayload(payload, 'workspaceId')
  const triggerMessageId = stringPayload(payload, 'triggerMessageId')
  const agentId = stringPayload(payload, 'agentId')
  const runId = stringPayload(payload, 'runId')
  const forbiddenRuntimeActions = readPayloadStringArray(payload, 'forbiddenRuntimeActions')
  const payloadRecord = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {}
  const payloadComplete = Boolean(
    runnerDispatchRequestAuditEventId
    && runnerDispatchRequestAuditEventId === input.requestEvent?.id
    && runnerDispatchExecutionIdempotencyKey
    && runnerDispatchRequestIdempotencyKey
    && checkpointRestoreDecisionId === input.gate.checkpointRestoreDecisionId
    && runtimeExecutionPlanId === input.gate.runtimeExecutionPlanId
    && resumeApprovalId === input.gate.resumeApprovalId
    && checkpointId === input.gate.checkpointId
    && conversationId === input.gate.conversationId
    && workspaceId === input.gate.workspaceId
    && triggerMessageId === input.gate.triggerMessageId
    && agentId === input.gate.agentId
    && runId
    && payloadRecord.killSwitchConfirmed === true
    && payloadRecord.runnerDispatchExecutionMode === 'call_agentrunner_run'
    && payloadRecord.executionPolicy === 'checkpoint_restore_runtime_resume_runner_dispatch_execution_adapter_agentrunner_run_only'
  )
  const agentRunLineageValid = Boolean(
    input.agentRun
    && input.agentRun.conversationId === conversationId
    && input.agentRun.agentId === agentId
    && input.agentRun.triggerMessageId === triggerMessageId
  )
  const runnerQueueForbidden = ['bullmq_agent_run_enqueue', 'native_dispatch_queue_enqueue'].every((action) => forbiddenRuntimeActions.includes(action))
  const taskWorkerLeaseForbidden = ['task_lease_mutation', 'worker_lease_mutation'].every((action) => forbiddenRuntimeActions.includes(action))
  const langGraphForbidden = forbiddenRuntimeActions.includes('langgraph_adapter')
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification['checks'] = [
    {
      id: 'runner-execution-audit-event-present',
      status: input.executionEvent ? 'pass' : 'fail',
      detail: input.executionEvent
        ? `Runner execution audit event ${input.executionEvent.id} exists.`
        : 'Runner execution started audit event is required.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'runner-execution-audit-event-type-valid',
      status: input.executionEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT ? 'pass' : 'fail',
      detail: input.executionEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT
        ? `Audit event type is ${CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT}.`
        : `Audit event ${CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT} is required.`,
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'runner-execution-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Runner execution replay outbox ${input.outbox.id} exists.`
        : 'Runner execution replay outbox evidence is required.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'runner-execution-payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Runner execution payload includes request evidence, checkpoint lineage, runner args, run id, kill switch, and execution policy.'
        : 'Runner execution payload is missing required request evidence, lineage, runner args, run id, kill switch, or execution policy fields.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'run-id-present',
      status: runId ? 'pass' : 'fail',
      detail: runId ? `Runner execution produced run id ${runId}.` : 'Runner execution must record a run id.',
      evidenceId: runId,
    },
    {
      id: 'agent-run-row-present',
      status: input.agentRun ? 'pass' : 'fail',
      detail: input.agentRun
        ? `Agent run row ${input.agentRun.id} exists with status ${input.agentRun.status}.`
        : 'Agent run row is required for the recorded run id.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'agent-run-lineage-valid',
      status: agentRunLineageValid ? 'pass' : 'fail',
      detail: agentRunLineageValid
        ? 'Agent run row matches conversation, agent, and trigger message lineage.'
        : 'Agent run row must match conversation, agent, and trigger message lineage.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports runner dispatch execution executed.'
        : `Graph projection is ${input.graphProjectionStatus}, not executed.`,
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'runner-queue-still-forbidden',
      status: runnerQueueForbidden ? 'pass' : 'fail',
      detail: runnerQueueForbidden
        ? 'BullMQ and native runner queue enqueues remain forbidden after execution adapter start.'
        : 'BullMQ and native runner queue enqueues must remain forbidden after execution adapter start.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'task-worker-lease-still-forbidden',
      status: taskWorkerLeaseForbidden ? 'pass' : 'fail',
      detail: taskWorkerLeaseForbidden
        ? 'Task and worker lease mutations remain forbidden after execution adapter start.'
        : 'Task and worker lease mutations must remain forbidden after execution adapter start.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden after execution adapter start.'
        : 'LangGraph adapter execution must remain forbidden after execution adapter start.',
      evidenceId: input.executionEvent?.id ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)
  const effectiveForbiddenRuntimeActions = forbiddenRuntimeActions.length > 0
    ? forbiddenRuntimeActions
    : checkpointRestoreRuntimeRunnerDispatchExecutionForbiddenRuntimeActions()

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerificationSchema.parse({
    id: `crcrrpev_${checkpointRestoreDecisionId ?? input.gate.projectId}`,
    projectId: input.gate.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    runnerExecutionAuditEventId: input.executionEvent?.id ?? null,
    runnerExecutionOutboxId: input.outbox?.id ?? null,
    runnerDispatchRequestAuditEventId,
    runnerDispatchRequestOutboxId,
    runnerDispatchExecutionIdempotencyKey,
    runnerDispatchRequestIdempotencyKey,
    checkpointRestoreDecisionId,
    runtimeExecutionPlanId,
    resumeApprovalId,
    checkpointId,
    conversationId,
    workspaceId,
    triggerMessageId,
    agentId,
    runId,
    agentRunStatus: input.agentRun?.status ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions: effectiveForbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_post_execution_verify_only_no_mutation',
    evidence: [
      ...input.gate.evidence,
      ...(input.requestEvent ? [{ kind: 'handoff' as const, id: input.requestEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT }] : []),
      ...(input.executionEvent ? [{ kind: 'handoff' as const, id: input.executionEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT }] : []),
      ...(input.outbox ? [{ kind: 'event' as const, id: input.outbox.id, label: 'Runner execution outbox' }] : []),
      ...(input.agentRun ? [{ kind: 'run' as const, id: input.agentRun.id, label: 'Agent run' }] : []),
    ],
    generatedAt: Date.now(),
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const postExecutionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification({
    projectId,
    approvalId: input.approvalId,
  })
  const runId = postExecutionVerification.runId
  const agentRun = runId
    ? await db.query.agentRuns.findFirst({ where: eq(schema.agentRuns.id, runId) }).then((row) => row ?? null)
    : null
  const outputMessages = runId && postExecutionVerification.conversationId
    ? await db.query.messages.findMany({
        where: and(
          eq(schema.messages.conversationId, postExecutionVerification.conversationId),
          eq(schema.messages.runId, runId),
        ),
        orderBy: [desc(schema.messages.createdAt)],
      })
    : []
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus'] =
    agentRun && isTerminalAgentRunStatus(agentRun.status) ? 'ready' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification({
    postExecutionVerification,
    agentRun,
    outputMessages,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const lifecycleCompletionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification({
    projectId,
    approvalId: input.approvalId,
  })
  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan(lifecycleCompletionVerification)
}

export async function requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval(
  input: RequestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalInput,
): Promise<{ approval: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord; created: boolean }> {
  const projectId = input.projectId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!projectId || !requestedBy) {
    throw new GraphRuntimeGateServiceError('projectId and requestedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan({
    projectId,
    approvalId: input.approvalId,
  })
  if (plan.status !== 'ready' || plan.planKind !== 'manual_recovery' || !plan.recoveryRequired || !plan.runId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime runner lifecycle recovery approval requires a ready manual recovery plan.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_PLAN_BLOCKED',
    )
  }

  const existing = (await listCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecords(projectId))
    .find((record) => record.recoveryPlanId === plan.id)
  if (existing) return { approval: existing, created: false }

  const reason = input.reason?.trim() || null
  const approval = await createProjectApproval({
    projectId,
    taskId: null,
    riskLevel: 'high',
    request: {
      kind: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_APPROVAL_KIND,
      recoveryPlanId: plan.id,
      recoveryPlanStatus: plan.status,
      recoveryPlanKind: plan.planKind,
      lifecycleCompletionVerificationId: plan.lifecycleCompletionVerificationId,
      runId: plan.runId,
      recoveryRequired: plan.recoveryRequired,
      requestedBy,
      reason,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_approval_only_no_retry',
      forbiddenRuntimeActions: [
        'agentrunner_retry',
        'runner_recovery_auto_retry',
        'runner_recovery_auto_requeue',
        'runner_queue_mutation',
        'task_lease_mutation',
        'worker_lease_mutation',
        'project_event_dispatch_write',
        'langgraph_adapter',
        'node_retry',
        'remote_runner_execution',
      ],
    },
  })

  return { approval: approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRecord(approval)!, created: true }
}

export async function listCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecords(
  projectId: string,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [asc(schema.projectApprovals.createdAt)],
  })
  return approvals
    .map(approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRecord)
    .filter((record): record is CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord => record !== null)
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlanInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const recoveryApprovalId = input.recoveryApprovalId?.trim() || null
  const approvals = await listCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecords(projectId)
  const approval = recoveryApprovalId
    ? approvals.find((record) => record.approvalId === recoveryApprovalId) ?? null
    : [...approvals].reverse().find((record) => record.approvalStatus === 'APPROVED') ?? approvals.at(-1) ?? null

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan({
    projectId,
    approval,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRunInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const recoveryExecutionPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const recoveryMutationIdempotencyKey = recoveryExecutionPlan.recoveryExecutionIdempotencyKey
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey(recoveryExecutionPlan.recoveryExecutionIdempotencyKey)
    : null
  const duplicateRecoveryMutationEvent = recoveryMutationIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, recoveryMutationIdempotencyKey),
        ),
      }).then((event) => event ?? null)
    : null

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({
    recoveryExecutionPlan,
    duplicateRecoveryMutationEvent,
  })
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  if (!projectId || !executedBy || !expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'projectId, expectedIdempotencyKey, and executedBy are required',
      'GRAPH_RUNTIME_INVALID_INPUT',
    )
  }

  const existingEvent = await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
    ),
  }).then((event) => event ?? null)
  if (existingEvent) {
    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationResultSchema.parse({
      id: `crcrrlrm_${existingEvent.id}`,
      projectId,
      status: 'already_applied',
      recoveryMutationDryRunId: stringPayload(existingEvent.payload, 'recoveryMutationDryRunId') ?? `crcrrlrmdr_${projectId}`,
      recoveryMutationDryRunStatus: 'ready',
      recoveryMutationIdempotencyKey: expectedIdempotencyKey,
      recoveryExecutionPlanId: stringPayload(existingEvent.payload, 'recoveryExecutionPlanId') ?? 'unknown_recovery_execution_plan',
      recoveryApprovalId: stringPayload(existingEvent.payload, 'recoveryApprovalId') ?? 'unknown_recovery_approval',
      recoveryApprovalStatus: 'APPROVED',
      recoveryPlanId: stringPayload(existingEvent.payload, 'recoveryPlanId') ?? 'unknown_recovery_plan',
      lifecycleCompletionVerificationId: stringPayload(existingEvent.payload, 'lifecycleCompletionVerificationId') ?? 'unknown_lifecycle_completion_verification',
      runId: stringPayload(existingEvent.payload, 'runId') ?? 'unknown_run',
      auditEventId: existingEvent.id,
      outboxId: null,
      executedWrites: 0,
      writeOrder: recoveryMutationWriteOrder(),
      recoveryMutationMode: 'record_manual_recovery_intent_only_no_retry',
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_intent_only_no_retry',
      evidence: [{ kind: 'handoff', id: existingEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT }],
      executedAt: Date.now(),
    })
  }

  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  if (dryRun.status !== 'ready' || !dryRun.recoveryMutationIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      dryRun.blockedReasons[0] ?? 'Checkpoint restore runtime runner lifecycle recovery mutation dry-run is not ready.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (dryRun.recoveryMutationIdempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_IDEMPOTENCY_CONFLICT',
    )
  }

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
      ))
      .get()
    if (duplicateEvent) {
      return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationResultSchema.parse({
        id: `crcrrlrm_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        recoveryMutationDryRunId: dryRun.id,
        recoveryMutationDryRunStatus: 'ready',
        recoveryMutationIdempotencyKey: expectedIdempotencyKey,
        recoveryExecutionPlanId: dryRun.recoveryExecutionPlanId,
        recoveryApprovalId: dryRun.recoveryApprovalId ?? 'unknown_recovery_approval',
        recoveryApprovalStatus: 'APPROVED',
        recoveryPlanId: dryRun.recoveryPlanId ?? 'unknown_recovery_plan',
        lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId ?? 'unknown_lifecycle_completion_verification',
        runId: dryRun.runId ?? 'unknown_run',
        auditEventId: duplicateEvent.id,
        outboxId: null,
        executedWrites: 0,
        writeOrder: recoveryMutationWriteOrder(),
        recoveryMutationMode: 'record_manual_recovery_intent_only_no_retry',
        forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(),
        executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_intent_only_no_retry',
        evidence: dryRun.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const reason = input.reason?.trim() || `Manual runner lifecycle recovery intent recorded for dry-run ${dryRun.id}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const payload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT,
      recoveryMutationDryRunId: dryRun.id,
      recoveryMutationIdempotencyKey: expectedIdempotencyKey,
      recoveryExecutionPlanId: dryRun.recoveryExecutionPlanId,
      recoveryApprovalId: dryRun.recoveryApprovalId,
      recoveryApprovalStatus: dryRun.recoveryApprovalStatus,
      recoveryPlanId: dryRun.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: dryRun.runId,
      reason,
      recoveryMutationMode: 'record_manual_recovery_intent_only_no_retry',
      expectedEffects: dryRun.expectedEffects,
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_intent_only_no_retry',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: expectedIdempotencyKey,
      payload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner lifecycle recovery audit event was not created.',
        'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationResultSchema.parse({
      id: `crcrrlrm_${auditEvent.id}`,
      projectId,
      status: 'executed',
      recoveryMutationDryRunId: dryRun.id,
      recoveryMutationDryRunStatus: 'ready',
      recoveryMutationIdempotencyKey: expectedIdempotencyKey,
      recoveryExecutionPlanId: dryRun.recoveryExecutionPlanId,
      recoveryApprovalId: dryRun.recoveryApprovalId,
      recoveryApprovalStatus: 'APPROVED',
      recoveryPlanId: dryRun.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: dryRun.runId,
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: recoveryMutationWriteOrder(),
      recoveryMutationMode: 'record_manual_recovery_intent_only_no_retry',
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_intent_only_no_retry',
      evidence: [
        ...dryRun.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const auditEvent = dryRun.recoveryMutationIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, dryRun.recoveryMutationIdempotencyKey),
        ),
      }).then((event) => event ?? null)
    : null
  const outbox = auditEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, auditEvent.id) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus'] =
    auditEvent ? 'executed' : dryRun.status === 'ready' ? 'ready' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification({
    dryRun,
    auditEvent,
    outbox,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlanInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan> {
  const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification(input)
  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan(verification)
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRunInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const retryExecutionPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const retryMutationIdempotencyKey = retryExecutionPlan.retryExecutionIdempotencyKey
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey(retryExecutionPlan.retryExecutionIdempotencyKey)
    : null
  const duplicateRetryMutationEvent = retryMutationIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, retryMutationIdempotencyKey),
        ),
      }).then((event) => event ?? null)
    : null

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun({
    retryExecutionPlan,
    duplicateRetryMutationEvent,
  })
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  if (!projectId || !executedBy || !expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'projectId, expectedIdempotencyKey, and executedBy are required',
      'GRAPH_RUNTIME_INVALID_INPUT',
    )
  }

  const existingEvent = await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
    ),
  }).then((event) => event ?? null)
  if (existingEvent) {
    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationResultSchema.parse({
      id: `crcrrlrrm_${existingEvent.id}`,
      projectId,
      status: 'already_applied',
      retryMutationDryRunId: stringPayload(existingEvent.payload, 'retryMutationDryRunId') ?? `crcrrlrrmdr_${projectId}`,
      retryMutationDryRunStatus: 'ready',
      retryMutationIdempotencyKey: expectedIdempotencyKey,
      retryExecutionPlanId: stringPayload(existingEvent.payload, 'retryExecutionPlanId') ?? 'unknown_retry_execution_plan',
      retryExecutionIdempotencyKey: stringPayload(existingEvent.payload, 'retryExecutionIdempotencyKey') ?? 'unknown_retry_execution',
      recoveryMutationAuditEventId: stringPayload(existingEvent.payload, 'recoveryMutationAuditEventId'),
      recoveryMutationOutboxId: stringPayload(existingEvent.payload, 'recoveryMutationOutboxId'),
      recoveryApprovalId: stringPayload(existingEvent.payload, 'recoveryApprovalId'),
      recoveryPlanId: stringPayload(existingEvent.payload, 'recoveryPlanId'),
      lifecycleCompletionVerificationId: stringPayload(existingEvent.payload, 'lifecycleCompletionVerificationId'),
      runId: stringPayload(existingEvent.payload, 'runId'),
      auditEventId: existingEvent.id,
      outboxId: null,
      executedWrites: 0,
      writeOrder: recoveryRetryMutationWriteOrder(),
      retryMutationMode: 'record_manual_retry_intent_only_no_retry',
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry',
      evidence: [{ kind: 'handoff', id: existingEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT }],
      executedAt: Date.now(),
    })
  }

  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  if (dryRun.status !== 'ready' || !dryRun.retryMutationIdempotencyKey || !dryRun.retryExecutionIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      dryRun.blockedReasons[0] ?? 'Checkpoint restore runtime runner lifecycle recovery retry mutation dry-run is not ready.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (dryRun.retryMutationIdempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_IDEMPOTENCY_CONFLICT',
    )
  }

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
      ))
      .get()
    if (duplicateEvent) {
      return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationResultSchema.parse({
        id: `crcrrlrrm_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        retryMutationDryRunId: dryRun.id,
        retryMutationDryRunStatus: 'ready',
        retryMutationIdempotencyKey: expectedIdempotencyKey,
        retryExecutionPlanId: dryRun.retryExecutionPlanId,
        retryExecutionIdempotencyKey: dryRun.retryExecutionIdempotencyKey,
        recoveryMutationAuditEventId: dryRun.recoveryMutationAuditEventId,
        recoveryMutationOutboxId: dryRun.recoveryMutationOutboxId,
        recoveryApprovalId: dryRun.recoveryApprovalId,
        recoveryPlanId: dryRun.recoveryPlanId,
        lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
        runId: dryRun.runId,
        auditEventId: duplicateEvent.id,
        outboxId: null,
        executedWrites: 0,
        writeOrder: recoveryRetryMutationWriteOrder(),
        retryMutationMode: 'record_manual_retry_intent_only_no_retry',
        forbiddenRuntimeActions: dryRun.forbiddenRuntimeActions,
        executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry',
        evidence: dryRun.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const reason = input.reason?.trim() || `Manual runner lifecycle retry intent recorded for dry-run ${dryRun.id}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const payload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT,
      retryMutationDryRunId: dryRun.id,
      retryMutationIdempotencyKey: expectedIdempotencyKey,
      retryExecutionPlanId: dryRun.retryExecutionPlanId,
      retryExecutionIdempotencyKey: dryRun.retryExecutionIdempotencyKey,
      recoveryMutationAuditEventId: dryRun.recoveryMutationAuditEventId,
      recoveryMutationOutboxId: dryRun.recoveryMutationOutboxId,
      recoveryApprovalId: dryRun.recoveryApprovalId,
      recoveryPlanId: dryRun.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: dryRun.runId,
      reason,
      retryMutationMode: 'record_manual_retry_intent_only_no_retry',
      expectedEffects: dryRun.expectedEffects,
      forbiddenRuntimeActions: dryRun.forbiddenRuntimeActions,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: expectedIdempotencyKey,
      payload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner lifecycle recovery retry audit event was not created.',
        'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationResultSchema.parse({
      id: `crcrrlrrm_${auditEvent.id}`,
      projectId,
      status: 'executed',
      retryMutationDryRunId: dryRun.id,
      retryMutationDryRunStatus: 'ready',
      retryMutationIdempotencyKey: expectedIdempotencyKey,
      retryExecutionPlanId: dryRun.retryExecutionPlanId,
      retryExecutionIdempotencyKey: dryRun.retryExecutionIdempotencyKey,
      recoveryMutationAuditEventId: dryRun.recoveryMutationAuditEventId,
      recoveryMutationOutboxId: dryRun.recoveryMutationOutboxId,
      recoveryApprovalId: dryRun.recoveryApprovalId,
      recoveryPlanId: dryRun.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: dryRun.runId,
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: recoveryRetryMutationWriteOrder(),
      retryMutationMode: 'record_manual_retry_intent_only_no_retry',
      forbiddenRuntimeActions: dryRun.forbiddenRuntimeActions,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry',
      evidence: [
        ...dryRun.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const auditEvent = dryRun.retryMutationIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, dryRun.retryMutationIdempotencyKey),
        ),
      }).then((event) => event ?? null)
    : null
  const outbox = auditEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, auditEvent.id) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus'] =
    auditEvent ? 'executed' : dryRun.status === 'ready' ? 'ready' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification({
    dryRun,
    auditEvent,
    outbox,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGateInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const retryPostMutationVerification =
    await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification({
      projectId,
      recoveryApprovalId: input.recoveryApprovalId,
    })

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate({
    retryPostMutationVerification,
  })
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterResult> {
  const projectId = input.projectId.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  const executedBy = input.executedBy.trim()
  if (!projectId || !expectedIdempotencyKey || !executedBy) {
    throw new GraphRuntimeGateServiceError('projectId, expectedIdempotencyKey, and executedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  if (input.confirmRetryExecution !== true) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime runner lifecycle recovery retry execution adapter requires confirmRetryExecution=true.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE',
    )
  }

  const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  if (gate.status !== 'ready' || !gate.canEnterRetryExecutionGate || !gate.retryExecutionIdempotencyKey || !gate.runId || !gate.retryMutationAuditEventId || !gate.retryExecutionPlanId) {
    throw new GraphRuntimeGateServiceError(
      gate.blockedReasons[0] ?? 'Checkpoint restore runtime runner lifecycle recovery retry execution gate is not ready.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE',
    )
  }
  const retryExecutionStartedIdempotencyKey = checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionStartedIdempotencyKey(gate.retryExecutionIdempotencyKey)
  if (retryExecutionStartedIdempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_IDEMPOTENCY_CONFLICT',
    )
  }

  const sourceRun = await db.query.agentRuns.findFirst({
    where: eq(schema.agentRuns.id, gate.runId),
  }).then((row) => row ?? null)
  if (!sourceRun?.conversationId || !sourceRun.agentId || !sourceRun.triggerMessageId) {
    throw new GraphRuntimeGateServiceError(
      'Retry execution adapter requires source failed run conversation, agent, and trigger message context.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE',
    )
  }

  const duplicateEvent = await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
    ),
  }).then((row) => row ?? null)
  if (duplicateEvent) {
    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterResultSchema.parse({
      id: `crcrrlrrea_${duplicateEvent.id}`,
      projectId,
      status: 'already_applied',
      retryExecutionGateId: gate.id,
      retryExecutionGateStatus: 'ready',
      retryExecutionIdempotencyKey: gate.retryExecutionIdempotencyKey,
      retryExecutionStartedIdempotencyKey: expectedIdempotencyKey,
      retryMutationAuditEventId: gate.retryMutationAuditEventId,
      retryMutationOutboxId: gate.retryMutationOutboxId,
      retryExecutionPlanId: gate.retryExecutionPlanId,
      sourceRunId: gate.runId,
      retryRunId: stringPayload(duplicateEvent.payload, 'retryRunId') ?? 'unknown_retry_run',
      conversationId: sourceRun.conversationId,
      agentId: sourceRun.agentId,
      triggerMessageId: sourceRun.triggerMessageId,
      retryExecutionMode: 'call_agentrunner_run_for_manual_retry',
      retryRunArgs: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryRunArgs(sourceRun, gate),
      auditEventId: duplicateEvent.id,
      outboxId: null,
      executedWrites: 0,
      writeOrder: retryExecutionAdapterWriteOrder(),
      killSwitchConfirmed: true,
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_adapter_agentrunner_run_only',
      evidence: [
        { kind: 'handoff', id: gate.retryMutationAuditEventId, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT },
        { kind: 'run', id: stringPayload(duplicateEvent.payload, 'retryRunId') ?? 'unknown_retry_run', label: 'AgentRunner retry run' },
      ],
      executedAt: Date.now(),
    })
  }

  const retryRunArgs = checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryRunArgs(sourceRun, gate)
  const executor = input.runnerExecutor ?? defaultRunnerDispatchExecutor
  const { runId: retryRunId } = await executor(retryRunArgs)
  if (!retryRunId) {
    throw new GraphRuntimeGateServiceError(
      'AgentRunner retry execution adapter did not return a runId.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE',
    )
  }

  return db.transaction((tx) => {
    const now = Date.now()
    const reason = input.reason?.trim() || `Checkpoint restore runtime runner lifecycle recovery retry execution started for source run ${gate.runId}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const auditPayload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT,
      retryExecutionGateId: gate.id,
      retryExecutionIdempotencyKey: gate.retryExecutionIdempotencyKey,
      retryExecutionStartedIdempotencyKey: expectedIdempotencyKey,
      retryMutationAuditEventId: gate.retryMutationAuditEventId,
      retryMutationOutboxId: gate.retryMutationOutboxId,
      retryExecutionPlanId: gate.retryExecutionPlanId,
      sourceRunId: gate.runId,
      retryRunId,
      conversationId: sourceRun.conversationId,
      agentId: sourceRun.agentId,
      triggerMessageId: sourceRun.triggerMessageId,
      retryRunArgs,
      reason,
      killSwitchConfirmed: true,
      retryExecutionMode: 'call_agentrunner_run_for_manual_retry',
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_adapter_agentrunner_run_only',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: expectedIdempotencyKey,
      payload: auditPayload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner lifecycle recovery retry execution audit event was not created',
        'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterResultSchema.parse({
      id: `crcrrlrrea_${auditEvent.id}`,
      projectId,
      status: 'executed',
      retryExecutionGateId: gate.id,
      retryExecutionGateStatus: 'ready',
      retryExecutionIdempotencyKey: gate.retryExecutionIdempotencyKey,
      retryExecutionStartedIdempotencyKey: expectedIdempotencyKey,
      retryMutationAuditEventId: gate.retryMutationAuditEventId,
      retryMutationOutboxId: gate.retryMutationOutboxId,
      retryExecutionPlanId: gate.retryExecutionPlanId,
      sourceRunId: gate.runId,
      retryRunId,
      conversationId: sourceRun.conversationId,
      agentId: sourceRun.agentId,
      triggerMessageId: sourceRun.triggerMessageId,
      retryExecutionMode: 'call_agentrunner_run_for_manual_retry',
      retryRunArgs,
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: retryExecutionAdapterWriteOrder(),
      killSwitchConfirmed: true,
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_adapter_agentrunner_run_only',
      evidence: [
        { kind: 'handoff', id: gate.retryMutationAuditEventId, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT },
        { kind: 'run', id: retryRunId, label: 'AgentRunner retry run' },
        { kind: 'event', id: outboxId, label: 'Runtime runner lifecycle recovery retry execution outbox' },
      ],
      executedAt: now,
    })
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const executionIdempotencyKey = gate.retryExecutionIdempotencyKey
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionStartedIdempotencyKey(gate.retryExecutionIdempotencyKey)
    : null
  const executionEvent = executionIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, executionIdempotencyKey),
        ),
      }).then((row) => row ?? null)
    : null
  const outbox = executionEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, executionEvent.id) }).then((row) => row ?? null)
    : null
  const retryRunId = stringPayload(executionEvent?.payload, 'retryRunId')
  const agentRun = retryRunId
    ? await db.query.agentRuns.findFirst({ where: eq(schema.agentRuns.id, retryRunId) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus'] =
    executionEvent ? 'executed' : gate.status === 'ready' ? 'ready' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification({
    gate,
    executionEvent,
    outbox,
    agentRun,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const retryPostExecutionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const retryRunId = retryPostExecutionVerification.retryRunId
  const agentRun = retryRunId
    ? await db.query.agentRuns.findFirst({ where: eq(schema.agentRuns.id, retryRunId) }).then((row) => row ?? null)
    : null
  const outputMessages = retryRunId && retryPostExecutionVerification.conversationId
    ? await db.query.messages.findMany({
        where: and(
          eq(schema.messages.conversationId, retryPostExecutionVerification.conversationId),
          eq(schema.messages.runId, retryRunId),
        ),
        orderBy: [desc(schema.messages.createdAt)],
      })
    : []
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus'] =
    agentRun && isTerminalAgentRunStatus(agentRun.status) ? 'ready' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification({
    retryPostExecutionVerification,
    agentRun,
    outputMessages,
    graphProjectionStatus,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const retryLifecycleCompletionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan({
    retryLifecycleCompletionVerification,
  })
}

export async function requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval(
  input: RequestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalInput,
): Promise<{ approval: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord; created: boolean }> {
  const projectId = input.projectId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!projectId || !requestedBy) {
    throw new GraphRuntimeGateServiceError('projectId and requestedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }

  const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  if (plan.status !== 'ready' || plan.planKind !== 'manual_retry_recovery' || !plan.recoveryRequired || !plan.retryRunId) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime runner lifecycle recovery retry outcome approval requires a ready manual retry recovery outcome plan.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_PLAN_BLOCKED',
    )
  }

  const existing = (await listCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecords(projectId))
    .find((record) => record.retryOutcomePlanId === plan.id)
  if (existing) return { approval: existing, created: false }

  const reason = input.reason?.trim() || null
  const approval = await createProjectApproval({
    projectId,
    taskId: null,
    riskLevel: 'high',
    request: {
      kind: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_APPROVAL_KIND,
      retryOutcomePlanId: plan.id,
      retryOutcomePlanStatus: plan.status,
      retryOutcomePlanKind: plan.planKind,
      recommendedAction: plan.recommendedAction,
      retryLifecycleCompletionVerificationId: plan.retryLifecycleCompletionVerificationId,
      retryRunId: plan.retryRunId,
      recoveryRequired: plan.recoveryRequired,
      requestedBy,
      reason,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_approval_only_no_retry',
      forbiddenRuntimeActions: [
        'additional_agentrunner_retry',
        'agentrunner_retry',
        'runner_recovery_auto_retry',
        'runner_recovery_auto_requeue',
        'runner_queue_mutation',
        'task_lease_mutation',
        'worker_lease_mutation',
        'project_event_dispatch_write',
        'langgraph_adapter',
        'node_retry',
        'remote_runner_execution',
      ],
    },
  })

  return { approval: approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord(approval)!, created: true }
}

export async function listCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecords(
  projectId: string,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [asc(schema.projectApprovals.createdAt)],
  })
  return approvals
    .map(approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord)
    .filter((record): record is CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord => record !== null)
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const retryOutcomePlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const retryOutcomeApprovalRecords = await listCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecords(projectId)
  const retryOutcomeApproval = input.recoveryApprovalId?.trim()
    ? retryOutcomeApprovalRecords.find((record) => record.approvalId === input.recoveryApprovalId?.trim()) ?? null
    : [...retryOutcomeApprovalRecords].reverse().find((record) => record.approvalStatus === 'APPROVED') ?? retryOutcomeApprovalRecords.at(-1) ?? null
  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan({
    retryOutcomePlan,
    retryOutcomeApproval,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const retryOutcomeRecoveryExecutionPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const retryOutcomeMutationIdempotencyKey = retryOutcomeRecoveryExecutionPlan.retryOutcomeRecoveryExecutionIdempotencyKey
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey(
      retryOutcomeRecoveryExecutionPlan.retryOutcomeRecoveryExecutionIdempotencyKey,
    )
    : null
  const duplicateRetryOutcomeMutationEvent = retryOutcomeMutationIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, retryOutcomeMutationIdempotencyKey),
        ),
      }).then((event) => event ?? null)
    : null

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun({
    retryOutcomeRecoveryExecutionPlan,
    duplicateRetryOutcomeMutationEvent,
  })
}

export async function getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification(
  input: GetCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerificationInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification> {
  const projectId = input.projectId.trim()
  if (!projectId) {
    throw new GraphRuntimeGateServiceError('projectId is required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  const auditEvent = dryRun.retryOutcomeMutationIdempotencyKey
    ? await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.idempotencyKey, dryRun.retryOutcomeMutationIdempotencyKey),
        ),
      }).then((event) => event ?? null)
    : await db.query.projectEvents.findFirst({
        where: and(
          eq(schema.projectEvents.projectId, projectId),
          eq(schema.projectEvents.type, CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT),
        ),
      }).then((event) => event ?? null)
  const outbox = auditEvent
    ? await db.query.projectEventOutbox.findFirst({ where: eq(schema.projectEventOutbox.eventId, auditEvent.id) }).then((row) => row ?? null)
    : null
  const graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus'] =
    auditEvent ? 'executed' : dryRun.status === 'ready' ? 'ready' : 'blocked'

  return buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification({
    dryRun,
    auditEvent,
    outbox,
    graphProjectionStatus,
  })
}

export async function executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter(
  input: ExecuteCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterInput,
): Promise<CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResult> {
  const projectId = input.projectId.trim()
  const executedBy = input.executedBy.trim()
  const expectedIdempotencyKey = input.expectedIdempotencyKey.trim()
  if (!projectId || !executedBy || !expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError('projectId, expectedIdempotencyKey, and executedBy are required', 'GRAPH_RUNTIME_INVALID_INPUT')
  }
  if (input.confirmRetryOutcomeMutation !== true) {
    throw new GraphRuntimeGateServiceError(
      'Checkpoint restore runtime runner lifecycle recovery retry outcome mutation adapter requires confirmRetryOutcomeMutation=true.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_NOT_EXECUTABLE',
    )
  }

  const existingEvent = await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
    ),
  }).then((event) => event ?? null)
  if (existingEvent) {
    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResultSchema.parse({
      id: `crcrrlrroma_${existingEvent.id}`,
      projectId,
      status: 'already_applied',
      retryOutcomeMutationIdempotencyKey: expectedIdempotencyKey,
      retryOutcomeRecoveryExecutionPlanId: stringPayload(existingEvent.payload, 'retryOutcomeRecoveryExecutionPlanId') ?? `crcrrlrreplan_${projectId}`,
      retryOutcomeRecoveryExecutionIdempotencyKey: stringPayload(existingEvent.payload, 'retryOutcomeRecoveryExecutionIdempotencyKey') ?? 'unknown_retry_outcome_recovery_execution',
      retryOutcomeApprovalId: stringPayload(existingEvent.payload, 'retryOutcomeApprovalId') ?? 'unknown_retry_outcome_approval',
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: numberPayload(existingEvent.payload, 'retryOutcomeApprovalVersion') ?? 1,
      retryOutcomePlanId: stringPayload(existingEvent.payload, 'retryOutcomePlanId') ?? 'unknown_retry_outcome_plan',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: stringPayload(existingEvent.payload, 'retryLifecycleCompletionVerificationId') ?? 'unknown_retry_lifecycle_completion_verification',
      retryRunId: stringPayload(existingEvent.payload, 'retryRunId'),
      recoveryRequired: existingEvent.payload && typeof existingEvent.payload === 'object' && 'recoveryRequired' in existingEvent.payload
        ? (existingEvent.payload as Record<string, unknown>).recoveryRequired === true
        : true,
      retryOutcomeMutationMode: 'record_manual_retry_outcome_recovery_request_only_no_retry',
      auditEventId: existingEvent.id,
      outboxId: null,
      executedWrites: 0,
      writeOrder: retryOutcomeMutationAdapterWriteOrder(),
      forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationForbiddenRuntimeActions(),
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_intent_only_no_retry',
      evidence: [{ kind: 'handoff', id: existingEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT }],
      executedAt: Date.now(),
    })
  }

  const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun({
    projectId,
    recoveryApprovalId: input.recoveryApprovalId,
  })
  if (
    dryRun.status !== 'ready'
    || !dryRun.retryOutcomeMutationIdempotencyKey
    || !dryRun.retryOutcomeRecoveryExecutionPlanId
    || !dryRun.retryOutcomeRecoveryExecutionIdempotencyKey
    || !dryRun.retryOutcomeApprovalId
    || !dryRun.retryOutcomePlanId
    || dryRun.retryOutcomeApprovalStatus !== 'APPROVED'
    || dryRun.retryOutcomePlanKind !== 'manual_retry_recovery'
    || !dryRun.recoveryRequired
  ) {
    throw new GraphRuntimeGateServiceError(
      dryRun.blockedReasons[0] ?? 'Checkpoint restore runtime runner lifecycle recovery retry outcome mutation dry-run is not ready.',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_NOT_EXECUTABLE',
    )
  }
  if (dryRun.retryOutcomeMutationIdempotencyKey !== expectedIdempotencyKey) {
    throw new GraphRuntimeGateServiceError(
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_IDEMPOTENCY_CONFLICT',
      'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_IDEMPOTENCY_CONFLICT',
    )
  }

  return db.transaction((tx) => {
    const duplicateEvent = tx
      .select()
      .from(schema.projectEvents)
      .where(and(
        eq(schema.projectEvents.projectId, projectId),
        eq(schema.projectEvents.idempotencyKey, expectedIdempotencyKey),
      ))
      .get()
    if (duplicateEvent) {
      return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResultSchema.parse({
        id: `crcrrlrroma_${duplicateEvent.id}`,
        projectId,
        status: 'already_applied',
        retryOutcomeMutationIdempotencyKey: expectedIdempotencyKey,
        retryOutcomeRecoveryExecutionPlanId: dryRun.retryOutcomeRecoveryExecutionPlanId,
        retryOutcomeRecoveryExecutionIdempotencyKey: dryRun.retryOutcomeRecoveryExecutionIdempotencyKey,
        retryOutcomeApprovalId: dryRun.retryOutcomeApprovalId,
        retryOutcomeApprovalStatus: 'APPROVED',
        retryOutcomeApprovalVersion: dryRun.retryOutcomeApprovalVersion ?? 1,
        retryOutcomePlanId: dryRun.retryOutcomePlanId,
        retryOutcomePlanStatus: 'ready',
        retryOutcomePlanKind: 'manual_retry_recovery',
        retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
        retryLifecycleCompletionVerificationId: dryRun.retryLifecycleCompletionVerificationId,
        retryRunId: dryRun.retryRunId,
        recoveryRequired: dryRun.recoveryRequired,
        retryOutcomeMutationMode: 'record_manual_retry_outcome_recovery_request_only_no_retry',
        auditEventId: duplicateEvent.id,
        outboxId: null,
        executedWrites: 0,
        writeOrder: retryOutcomeMutationAdapterWriteOrder(),
        forbiddenRuntimeActions: dryRun.forbiddenRuntimeActions,
        executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_intent_only_no_retry',
        evidence: dryRun.evidence,
        executedAt: Date.now(),
      })
    }

    const now = Date.now()
    const reason = input.reason?.trim() || `Checkpoint restore runtime runner lifecycle recovery retry outcome requested for dry-run ${dryRun.id}.`
    const auditEventId = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const payload = {
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT,
      retryOutcomeMutationIdempotencyKey: expectedIdempotencyKey,
      retryOutcomeRecoveryExecutionPlanId: dryRun.retryOutcomeRecoveryExecutionPlanId,
      retryOutcomeRecoveryExecutionIdempotencyKey: dryRun.retryOutcomeRecoveryExecutionIdempotencyKey,
      retryOutcomeApprovalId: dryRun.retryOutcomeApprovalId,
      retryOutcomeApprovalVersion: dryRun.retryOutcomeApprovalVersion,
      retryOutcomePlanId: dryRun.retryOutcomePlanId,
      retryOutcomePlanStatus: dryRun.retryOutcomePlanStatus,
      retryOutcomePlanKind: dryRun.retryOutcomePlanKind,
      retryOutcomeRecommendedAction: dryRun.retryOutcomeRecommendedAction,
      retryLifecycleCompletionVerificationId: dryRun.retryLifecycleCompletionVerificationId,
      retryRunId: dryRun.retryRunId,
      recoveryRequired: dryRun.recoveryRequired,
      reason,
      retryOutcomeMutationMode: 'record_manual_retry_outcome_recovery_request_only_no_retry',
      expectedEffects: dryRun.expectedEffects,
      forbiddenRuntimeActions: dryRun.forbiddenRuntimeActions,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_intent_only_no_retry',
    }
    tx.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId,
      taskId: null,
      type: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT,
      actorType: 'user',
      actorId: executedBy,
      idempotencyKey: expectedIdempotencyKey,
      payload,
      createdAt: now,
    }).run()
    const auditEvent = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, auditEventId)).get()
    if (!auditEvent) {
      throw new GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner lifecycle recovery retry outcome audit event was not created.',
        'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_NOT_EXECUTABLE',
      )
    }
    tx.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId,
      eventId: auditEvent.id,
      eventOrdinal: auditEvent.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId,
        eventId: auditEvent.id,
        eventOrdinal: auditEvent.eventOrdinal,
        type: auditEvent.type,
        actorType: auditEvent.actorType,
        actorId: auditEvent.actorId,
        payload: auditEvent.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResultSchema.parse({
      id: `crcrrlrroma_${auditEvent.id}`,
      projectId,
      status: 'executed',
      retryOutcomeMutationIdempotencyKey: expectedIdempotencyKey,
      retryOutcomeRecoveryExecutionPlanId: dryRun.retryOutcomeRecoveryExecutionPlanId,
      retryOutcomeRecoveryExecutionIdempotencyKey: dryRun.retryOutcomeRecoveryExecutionIdempotencyKey,
      retryOutcomeApprovalId: dryRun.retryOutcomeApprovalId,
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: dryRun.retryOutcomeApprovalVersion ?? 1,
      retryOutcomePlanId: dryRun.retryOutcomePlanId,
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: dryRun.retryLifecycleCompletionVerificationId,
      retryRunId: dryRun.retryRunId,
      recoveryRequired: dryRun.recoveryRequired,
      retryOutcomeMutationMode: 'record_manual_retry_outcome_recovery_request_only_no_retry',
      auditEventId: auditEvent.id,
      outboxId,
      executedWrites: 2,
      writeOrder: retryOutcomeMutationAdapterWriteOrder(),
      forbiddenRuntimeActions: dryRun.forbiddenRuntimeActions,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_intent_only_no_retry',
      evidence: [
        ...dryRun.evidence,
        { kind: 'handoff', id: auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT },
        { kind: 'event', id: outboxId, label: 'Retry outcome recovery request outbox' },
      ],
      executedAt: now,
    })
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan(input: {
  retryOutcomePlan: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan
  retryOutcomeApproval: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan {
  const approvalApproved = input.retryOutcomeApproval?.approvalStatus === 'APPROVED'
  const manualRetryRecoveryPlanReady =
    input.retryOutcomePlan.status === 'ready' && input.retryOutcomePlan.planKind === 'manual_retry_recovery'
  const manualRetryRecoveryRequired = input.retryOutcomePlan.recoveryRequired === true
  const retryRunPresent = Boolean(input.retryOutcomePlan.retryRunId)
  const idempotencyKey = approvalApproved && input.retryOutcomeApproval
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionIdempotencyKey(
      input.retryOutcomePlan.id,
      input.retryOutcomeApproval.approvalId,
    )
    : null
  const plannedRecoverySteps: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan['plannedRecoverySteps'] =
    approvalApproved && manualRetryRecoveryPlanReady && manualRetryRecoveryRequired && retryRunPresent
      ? [
          'review_retry_runner_error_evidence',
          'classify_retry_failure_mode',
          'confirm_operator_retry_recovery_decision',
          'preserve_retry_run_output_evidence',
          'prepare_future_retry_mutation_inputs',
          'require_separate_retry_mutation_gate',
          'verify_no_auto_retry_from_execution_plan',
        ]
      : []
  const writeOrder: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan['writeOrder'] =
    idempotencyKey
      ? [
          'verify_retry_outcome_approval_approved',
          'verify_manual_retry_recovery_plan_ready',
          'derive_retry_outcome_recovery_execution_idempotency_key',
          'prepare_future_retry_mutation_inputs',
          'require_separate_retry_mutation_gate',
        ]
      : []
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan['checks'] = [
    {
      id: 'retry-outcome-approval-approved',
      status: approvalApproved ? 'pass' : 'fail',
      detail: approvalApproved
        ? `Retry outcome approval ${input.retryOutcomeApproval?.approvalId} is APPROVED.`
        : input.retryOutcomeApproval
          ? `Retry outcome approval ${input.retryOutcomeApproval.approvalId} is ${input.retryOutcomeApproval.approvalStatus}, not APPROVED.`
          : 'An APPROVED retry outcome approval is required before generating a recovery execution plan.',
      evidenceId: input.retryOutcomeApproval?.approvalId ?? null,
    },
    {
      id: 'retry-outcome-manual-recovery-plan-ready',
      status: manualRetryRecoveryPlanReady ? 'pass' : 'fail',
      detail: manualRetryRecoveryPlanReady
        ? `Manual retry recovery plan ${input.retryOutcomePlan.id} is ready.`
        : 'Retry outcome recovery execution planning requires a ready manual retry recovery plan.',
      evidenceId: input.retryOutcomePlan.id,
    },
    {
      id: 'retry-outcome-manual-recovery-required',
      status: manualRetryRecoveryRequired ? 'pass' : 'fail',
      detail: manualRetryRecoveryRequired
        ? 'The retry terminal outcome requires manual recovery.'
        : 'Retry outcome recovery execution planning is blocked unless manual recovery is required.',
      evidenceId: input.retryOutcomePlan.retryLifecycleCompletionVerificationId,
    },
    {
      id: 'retry-run-id-present',
      status: retryRunPresent ? 'pass' : 'fail',
      detail: retryRunPresent
        ? `Failed retry run ${input.retryOutcomePlan.retryRunId} is linked to the retry outcome plan.`
        : 'A failed retry run id is required before planning retry outcome recovery execution.',
      evidenceId: input.retryOutcomePlan.retryRunId ?? null,
    },
    {
      id: 'retry-outcome-recovery-execution-idempotency-key-derived',
      status: idempotencyKey ? 'pass' : 'fail',
      detail: idempotencyKey
        ? `Retry outcome recovery execution idempotency key ${idempotencyKey} is deterministic.`
        : 'Retry outcome recovery execution idempotency key cannot be derived until the approval is APPROVED.',
      evidenceId: input.retryOutcomeApproval?.approvalId ?? null,
    },
    {
      id: 'separate-mutation-gate-required',
      status: 'pass',
      detail: 'This gate only prepares a retry outcome recovery execution plan; a later mutation gate is required for any retry.',
      evidenceId: input.retryOutcomeApproval?.approvalId ?? null,
    },
    {
      id: 'no-runner-retry-during-execution-plan',
      status: 'pass',
      detail: 'The execution plan gate does not call AgentRunner or retry the failed run.',
      evidenceId: input.retryOutcomePlan.retryRunId ?? null,
    },
    {
      id: 'no-queue-lease-mutation-during-execution-plan',
      status: 'pass',
      detail: 'The execution plan gate does not requeue tasks or mutate task/worker leases.',
      evidenceId: input.retryOutcomeApproval?.approvalId ?? null,
    },
    {
      id: 'no-langgraph-execution-during-execution-plan',
      status: 'pass',
      detail: 'The execution plan gate does not call LangGraph or any remote runner adapter.',
      evidenceId: input.retryOutcomeApproval?.approvalId ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)
  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanSchema.parse({
    id: input.retryOutcomePlan ? `crcrrlrrorep_${input.retryOutcomePlan.id}` : `crcrrlrrorep_${Date.now()}`,
    projectId: input.retryOutcomePlan.projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    retryOutcomeApprovalId: input.retryOutcomeApproval?.approvalId ?? null,
    retryOutcomeApprovalStatus: input.retryOutcomeApproval?.approvalStatus ?? null,
    retryOutcomeApprovalVersion: input.retryOutcomeApproval?.approvalVersion ?? null,
    retryOutcomePlanId: input.retryOutcomePlan.id ?? null,
    retryOutcomePlanStatus: input.retryOutcomePlan.status,
    retryOutcomePlanKind: input.retryOutcomePlan.planKind,
    retryOutcomeRecommendedAction: input.retryOutcomePlan.recommendedAction,
    retryLifecycleCompletionVerificationId: input.retryOutcomePlan.retryLifecycleCompletionVerificationId ?? null,
    retryRunId: input.retryOutcomePlan.retryRunId ?? null,
    recoveryRequired: input.retryOutcomePlan.recoveryRequired,
    retryOutcomeRecoveryExecutionIdempotencyKey: idempotencyKey,
    targetAction: 'manual_runner_retry_outcome_recovery',
    plannedRecoverySteps,
    writeOrder,
    checks,
    allowedRuntimeActions: ['prepare_retry_outcome_recovery_execution_plan'],
    forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanForbiddenActions(),
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan_only_no_retry',
    evidence: input.retryOutcomePlan.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun(input: {
  retryOutcomeRecoveryExecutionPlan: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan
  duplicateRetryOutcomeMutationEvent: ProjectEventRow | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun {
  const planReady = input.retryOutcomeRecoveryExecutionPlan.status === 'ready'
  const approvalStillApproved = input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalStatus === 'APPROVED'
  const mutationIdempotencyKey = input.retryOutcomeRecoveryExecutionPlan.retryOutcomeRecoveryExecutionIdempotencyKey
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey(
      input.retryOutcomeRecoveryExecutionPlan.retryOutcomeRecoveryExecutionIdempotencyKey,
    )
    : null
  const noDuplicate = !input.duplicateRetryOutcomeMutationEvent
  const expectedEffects: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun['expectedEffects'] =
    planReady && mutationIdempotencyKey
      ? [
          { target: 'project_events', effect: 'append_manual_retry_outcome_recovery_requested_event', mode: 'future_mutation_only' },
          { target: 'project_event_outbox', effect: 'enqueue_manual_retry_outcome_recovery_evidence', mode: 'future_mutation_only' },
          { target: 'agent_runs', effect: 'preserve_retry_outcome_failure_evidence', mode: 'future_mutation_only' },
          { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
          { target: 'project_tasks', effect: 'no_requeue', mode: 'forbidden' },
          { target: 'worker_leases', effect: 'no_lease_mutation', mode: 'forbidden' },
          { target: 'langgraph_adapter', effect: 'no_langgraph_call', mode: 'forbidden' },
        ]
      : []
  const simulatedWriteOrder: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun['simulatedWriteOrder'] =
    planReady && mutationIdempotencyKey
      ? [
          'verify_retry_outcome_recovery_execution_plan_ready',
          'verify_retry_outcome_recovery_mutation_idempotency',
          'verify_no_duplicate_retry_outcome_mutation_event',
          'append_manual_retry_outcome_recovery_requested_event',
          'enqueue_manual_retry_outcome_recovery_evidence',
          'verify_retry_outcome_recovery_mutation_dry_run_result',
        ]
      : []
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun['checks'] = [
    {
      id: 'retry-outcome-recovery-execution-plan-ready',
      status: planReady ? 'pass' : 'fail',
      detail: planReady
        ? `Retry outcome recovery execution plan ${input.retryOutcomeRecoveryExecutionPlan.id} is ready.`
        : `Retry outcome recovery execution plan ${input.retryOutcomeRecoveryExecutionPlan.id} is ${input.retryOutcomeRecoveryExecutionPlan.status}.`,
      evidenceId: input.retryOutcomeRecoveryExecutionPlan.id,
    },
    {
      id: 'retry-outcome-approval-still-approved',
      status: approvalStillApproved ? 'pass' : 'fail',
      detail: approvalStillApproved
        ? `Retry outcome approval ${input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalId} is still APPROVED.`
        : 'Retry outcome mutation dry-run requires an APPROVED retry outcome approval.',
      evidenceId: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalId,
    },
    {
      id: 'retry-outcome-recovery-mutation-idempotency-key-present',
      status: mutationIdempotencyKey ? 'pass' : 'fail',
      detail: mutationIdempotencyKey
        ? `Retry outcome mutation dry-run idempotency key ${mutationIdempotencyKey} is deterministic.`
        : 'Retry outcome mutation dry-run idempotency key is unavailable until the execution plan is ready.',
      evidenceId: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalId,
    },
    {
      id: 'no-duplicate-retry-outcome-mutation-event',
      status: noDuplicate ? 'pass' : 'fail',
      detail: noDuplicate
        ? 'No existing retry outcome mutation event uses this idempotency key.'
        : `Retry outcome mutation event ${input.duplicateRetryOutcomeMutationEvent?.id} already uses this idempotency key.`,
      evidenceId: input.duplicateRetryOutcomeMutationEvent?.id ?? null,
    },
    {
      id: 'expected-effects-declared',
      status: expectedEffects.length > 0 ? 'pass' : 'fail',
      detail: expectedEffects.length > 0
        ? 'Dry-run declares future retry outcome mutation effects and forbidden runtime effects.'
        : 'Dry-run cannot declare future retry outcome mutation effects until the execution plan is ready.',
      evidenceId: input.retryOutcomeRecoveryExecutionPlan.id,
    },
    {
      id: 'no-runner-retry-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not call AgentRunner or retry the failed run.',
      evidenceId: input.retryOutcomeRecoveryExecutionPlan.retryRunId,
    },
    {
      id: 'no-queue-lease-mutation-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not requeue tasks or mutate runner/task/worker leases.',
      evidenceId: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalId,
    },
    {
      id: 'no-langgraph-execution-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not call LangGraph or remote runner adapters.',
      evidenceId: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunSchema.parse({
    id: `crcrrlromdr_${input.retryOutcomeRecoveryExecutionPlan.id}`,
    projectId: input.retryOutcomeRecoveryExecutionPlan.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    retryOutcomeRecoveryExecutionPlanId: input.retryOutcomeRecoveryExecutionPlan.id,
    retryOutcomeRecoveryExecutionPlanStatus: input.retryOutcomeRecoveryExecutionPlan.status,
    retryOutcomeRecoveryExecutionIdempotencyKey: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeRecoveryExecutionIdempotencyKey,
    retryOutcomeMutationIdempotencyKey: mutationIdempotencyKey,
    duplicateRetryOutcomeMutationEventId: input.duplicateRetryOutcomeMutationEvent?.id ?? null,
    retryOutcomeApprovalId: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalId,
    retryOutcomeApprovalStatus: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalStatus,
    retryOutcomeApprovalVersion: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeApprovalVersion,
    retryOutcomePlanId: input.retryOutcomeRecoveryExecutionPlan.retryOutcomePlanId,
    retryOutcomePlanStatus: input.retryOutcomeRecoveryExecutionPlan.retryOutcomePlanStatus,
    retryOutcomePlanKind: input.retryOutcomeRecoveryExecutionPlan.retryOutcomePlanKind,
    retryOutcomeRecommendedAction: input.retryOutcomeRecoveryExecutionPlan.retryOutcomeRecommendedAction,
    retryLifecycleCompletionVerificationId: input.retryOutcomeRecoveryExecutionPlan.retryLifecycleCompletionVerificationId,
    retryRunId: input.retryOutcomeRecoveryExecutionPlan.retryRunId,
    recoveryRequired: input.retryOutcomeRecoveryExecutionPlan.recoveryRequired,
    expectedEffects,
    simulatedWriteOrder,
    checks,
    forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanForbiddenActions(),
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_dry_run_only_no_retry',
    evidence: input.retryOutcomeRecoveryExecutionPlan.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification(input: {
  gate: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate
  executionEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  agentRun: AgentRunRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification {
  const payload = input.executionEvent?.payload
  const retryExecutionGateId = stringPayload(payload, 'retryExecutionGateId')
  const retryExecutionIdempotencyKey = stringPayload(payload, 'retryExecutionIdempotencyKey')
  const retryExecutionStartedIdempotencyKey = stringPayload(payload, 'retryExecutionStartedIdempotencyKey')
  const retryMutationAuditEventId = stringPayload(payload, 'retryMutationAuditEventId')
  const retryMutationOutboxId = stringPayload(payload, 'retryMutationOutboxId')
  const retryExecutionPlanId = stringPayload(payload, 'retryExecutionPlanId')
  const sourceRunId = stringPayload(payload, 'sourceRunId')
  const retryRunId = stringPayload(payload, 'retryRunId')
  const conversationId = stringPayload(payload, 'conversationId')
  const agentId = stringPayload(payload, 'agentId')
  const triggerMessageId = stringPayload(payload, 'triggerMessageId')
  const forbiddenRuntimeActions = readPayloadStringArray(payload, 'forbiddenRuntimeActions')
  const payloadRecord = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {}
  const retryRunArgs = payloadRecord.retryRunArgs && typeof payloadRecord.retryRunArgs === 'object'
    ? payloadRecord.retryRunArgs as Record<string, unknown>
    : null
  const payloadComplete = Boolean(
    retryExecutionGateId === input.gate.id
    && retryExecutionIdempotencyKey === input.gate.retryExecutionIdempotencyKey
    && retryExecutionStartedIdempotencyKey
    && retryExecutionStartedIdempotencyKey === checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionStartedIdempotencyKey(input.gate.retryExecutionIdempotencyKey ?? '')
    && retryMutationAuditEventId === input.gate.retryMutationAuditEventId
    && retryMutationOutboxId === input.gate.retryMutationOutboxId
    && retryExecutionPlanId === input.gate.retryExecutionPlanId
    && sourceRunId === input.gate.runId
    && retryRunId
    && conversationId
    && agentId
    && triggerMessageId
    && retryRunArgs?.agentId === agentId
    && retryRunArgs?.conversationId === conversationId
    && retryRunArgs?.triggerMessageId === triggerMessageId
    && typeof retryRunArgs?.overridePrompt === 'string'
    && retryRunArgs.overridePrompt.trim()
    && payloadRecord.killSwitchConfirmed === true
    && payloadRecord.retryExecutionMode === 'call_agentrunner_run_for_manual_retry'
    && payloadRecord.executionPolicy === 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_adapter_agentrunner_run_only'
  )
  const agentRunLineageValid = Boolean(
    input.agentRun
    && input.agentRun.conversationId === conversationId
    && input.agentRun.agentId === agentId
    && input.agentRun.triggerMessageId === triggerMessageId
  )
  const runnerQueueForbidden = ['runner_recovery_auto_requeue', 'runner_queue_mutation'].every((action) => forbiddenRuntimeActions.includes(action))
  const taskWorkerLeaseForbidden = ['task_lease_mutation', 'worker_lease_mutation'].every((action) => forbiddenRuntimeActions.includes(action))
  const langGraphForbidden = forbiddenRuntimeActions.includes('langgraph_adapter')
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification['checks'] = [
    {
      id: 'retry-execution-audit-event-present',
      status: input.executionEvent ? 'pass' : 'fail',
      detail: input.executionEvent
        ? `Retry execution audit event ${input.executionEvent.id} exists.`
        : 'Retry execution started audit event is required.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'retry-execution-audit-event-type-valid',
      status: input.executionEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT ? 'pass' : 'fail',
      detail: input.executionEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT
        ? `Audit event type is ${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT}.`
        : `Audit event ${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT} is required.`,
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'retry-execution-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Retry execution replay outbox ${input.outbox.id} exists.`
        : 'Retry execution replay outbox evidence is required.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'retry-execution-payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Retry execution payload includes gate, idempotency, retry mutation evidence, retry plan, source run, retry run, runner args, kill switch, and execution policy.'
        : 'Retry execution payload is missing required gate, idempotency, retry mutation evidence, retry plan, source run, retry run, runner args, kill switch, or execution policy fields.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'retry-run-id-present',
      status: retryRunId ? 'pass' : 'fail',
      detail: retryRunId ? `Retry execution produced run id ${retryRunId}.` : 'Retry execution must record a retry run id.',
      evidenceId: retryRunId,
    },
    {
      id: 'retry-agent-run-row-present',
      status: input.agentRun ? 'pass' : 'fail',
      detail: input.agentRun
        ? `Retry agent run row ${input.agentRun.id} exists with status ${input.agentRun.status}.`
        : 'Agent run row is required for the recorded retry run id.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'retry-agent-run-lineage-valid',
      status: agentRunLineageValid ? 'pass' : 'fail',
      detail: agentRunLineageValid
        ? 'Retry agent run row matches conversation, agent, and trigger message lineage.'
        : 'Retry agent run row must match conversation, agent, and trigger message lineage.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports lifecycle recovery retry execution adapter evidence executed.'
        : `Graph projection is ${input.graphProjectionStatus}, not executed.`,
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'runner-queue-still-forbidden',
      status: runnerQueueForbidden ? 'pass' : 'fail',
      detail: runnerQueueForbidden
        ? 'Recovery auto-requeue and runner queue mutation remain forbidden after retry execution.'
        : 'Recovery auto-requeue and runner queue mutation must remain forbidden after retry execution.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'task-worker-lease-still-forbidden',
      status: taskWorkerLeaseForbidden ? 'pass' : 'fail',
      detail: taskWorkerLeaseForbidden
        ? 'Task and worker lease mutations remain forbidden after retry execution.'
        : 'Task and worker lease mutations must remain forbidden after retry execution.',
      evidenceId: input.executionEvent?.id ?? null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden after retry execution.'
        : 'LangGraph adapter execution must remain forbidden after retry execution.',
      evidenceId: input.executionEvent?.id ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationSchema.parse({
    id: `crcrrlrrpev_${input.executionEvent?.id ?? input.gate.id}`,
    projectId: input.gate.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    retryExecutionAuditEventId: input.executionEvent?.id ?? null,
    retryExecutionOutboxId: input.outbox?.id ?? null,
    retryExecutionGateId: retryExecutionGateId ?? input.gate.id,
    retryExecutionIdempotencyKey: retryExecutionIdempotencyKey ?? input.gate.retryExecutionIdempotencyKey,
    retryExecutionStartedIdempotencyKey,
    retryMutationAuditEventId: retryMutationAuditEventId ?? input.gate.retryMutationAuditEventId,
    retryMutationOutboxId: retryMutationOutboxId ?? input.gate.retryMutationOutboxId,
    retryExecutionPlanId: retryExecutionPlanId ?? input.gate.retryExecutionPlanId,
    sourceRunId: sourceRunId ?? input.gate.runId,
    retryRunId,
    conversationId,
    agentId,
    triggerMessageId,
    agentRunStatus: input.agentRun?.status ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_execution_verify_only_no_mutation',
    evidence: [
      ...input.gate.evidence,
      ...(input.executionEvent ? [{ kind: 'handoff' as const, id: input.executionEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT }] : []),
      ...(input.outbox ? [{ kind: 'handoff' as const, id: input.outbox.id, label: 'project_replay outbox' }] : []),
      ...(retryRunId ? [{ kind: 'run' as const, id: retryRunId, label: 'AgentRunner retry run' }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification(input: {
  retryPostExecutionVerification: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification
  agentRun: AgentRunRow | null
  outputMessages: MessageRow[]
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification {
  const runStatus = input.agentRun?.status ?? null
  const lifecycleOutcome = runStatus && isTerminalAgentRunStatus(runStatus) ? runStatus : null
  const recoveryRequired = runStatus === 'failed' || runStatus === 'aborted' || runStatus === 'cancelled'
  const outputMessageCount = input.outputMessages.filter((message) => message.role === 'agent' && message.status === 'complete').length
  const outputArtifactCount = input.outputMessages.reduce((sum, message) => sum + countArtifactRefs(message), 0)
  const errorEvidencePresent = Boolean(input.agentRun?.error?.trim())
  const completedOutcome = runStatus === 'complete' || runStatus === 'finalized'
  const outputEvidencePresent = completedOutcome
    ? outputMessageCount > 0 || outputArtifactCount > 0
    : Boolean(lifecycleOutcome && errorEvidencePresent)
  const recoveryEntryAvailable = !recoveryRequired || errorEvidencePresent
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification['checks'] = [
    {
      id: 'retry-post-execution-verification-ready',
      status: input.retryPostExecutionVerification.status === 'ready' ? 'pass' : 'fail',
      detail: input.retryPostExecutionVerification.status === 'ready'
        ? `Retry post-execution verification ${input.retryPostExecutionVerification.id} is ready.`
        : 'Retry post-execution verification must be ready before retry lifecycle completion verification.',
      evidenceId: input.retryPostExecutionVerification.id,
    },
    {
      id: 'retry-agent-run-row-present',
      status: input.agentRun ? 'pass' : 'fail',
      detail: input.agentRun
        ? `Retry agent run row ${input.agentRun.id} exists with status ${input.agentRun.status}.`
        : 'Retry agent run row is required for retry lifecycle completion verification.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'retry-agent-run-terminal',
      status: lifecycleOutcome ? 'pass' : 'fail',
      detail: lifecycleOutcome
        ? `Retry agent run reached terminal status ${lifecycleOutcome}.`
        : 'Retry agent run must reach complete, finalized, failed, aborted, or cancelled before lifecycle completion verification is ready.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'retry-agent-run-finished-at-present',
      status: input.agentRun?.finishedAt ? 'pass' : 'fail',
      detail: input.agentRun?.finishedAt
        ? `Retry agent run finished at ${input.agentRun.finishedAt}.`
        : 'Retry agent run finishedAt timestamp is required for terminal lifecycle evidence.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'retry-run-output-evidence-present',
      status: outputEvidencePresent ? 'pass' : 'fail',
      detail: outputEvidencePresent
        ? `Retry run output evidence includes ${outputMessageCount} complete message(s), ${outputArtifactCount} artifact reference(s), and ${errorEvidencePresent ? 'error recovery evidence' : 'no error recovery evidence'}.`
        : 'Completed retry runs require an output message or artifact reference; failed retry runs require error recovery evidence.',
      evidenceId: input.outputMessages[0]?.id ?? input.agentRun?.id ?? null,
    },
    {
      id: 'retry-artifact-message-linkage-readable',
      status: outputArtifactCount >= 0 ? 'pass' : 'fail',
      detail: `Retry artifact linkage scan found ${outputArtifactCount} artifact reference(s) in run messages.`,
      evidenceId: input.outputMessages.find((message) => countArtifactRefs(message) > 0)?.id ?? null,
    },
    {
      id: 'retry-failure-recovery-entry-available',
      status: recoveryEntryAvailable ? 'pass' : 'fail',
      detail: recoveryEntryAvailable
        ? recoveryRequired ? 'Terminal retry failure state has error evidence for manual recovery.' : 'Successful retry terminal state does not require failure recovery.'
        : 'Failed, aborted, or cancelled retry runs require error evidence before recovery can be planned.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'no-runner-retry-during-verify',
      status: 'pass',
      detail: 'Retry lifecycle completion verification is read-only and does not retry AgentRunner.',
      evidenceId: input.retryPostExecutionVerification.retryExecutionAuditEventId,
    },
    {
      id: 'no-queue-lease-mutation-during-verify',
      status: 'pass',
      detail: 'Retry lifecycle completion verification does not enqueue runner jobs or mutate task/worker leases.',
      evidenceId: input.retryPostExecutionVerification.retryExecutionAuditEventId,
    },
    {
      id: 'no-langgraph-execution-during-verify',
      status: 'pass',
      detail: 'Retry lifecycle completion verification does not execute LangGraph adapters.',
      evidenceId: input.retryPostExecutionVerification.retryExecutionAuditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationSchema.parse({
    id: `crcrrlrrlcv_${input.retryPostExecutionVerification.retryRunId ?? input.retryPostExecutionVerification.projectId}`,
    projectId: input.retryPostExecutionVerification.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    retryPostExecutionVerificationId: input.retryPostExecutionVerification.id,
    retryPostExecutionVerificationStatus: input.retryPostExecutionVerification.status,
    retryExecutionAuditEventId: input.retryPostExecutionVerification.retryExecutionAuditEventId,
    retryExecutionOutboxId: input.retryPostExecutionVerification.retryExecutionOutboxId,
    retryRunId: input.retryPostExecutionVerification.retryRunId,
    agentRunStatus: runStatus,
    runFinishedAt: input.agentRun?.finishedAt ?? null,
    lifecycleOutcome,
    recoveryRequired,
    outputMessageCount,
    outputArtifactCount,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions: [
      ...input.retryPostExecutionVerification.forbiddenRuntimeActions,
      'agentrunner_retry',
      'runner_recovery_auto_retry',
    ],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_lifecycle_completion_verify_only_no_mutation',
    evidence: [
      ...input.retryPostExecutionVerification.evidence,
      ...input.outputMessages.map((message) => ({ kind: 'event' as const, id: message.id, label: 'Retry run output message' })),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan(input: {
  retryLifecycleCompletionVerification: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan {
  const verification = input.retryLifecycleCompletionVerification
  const lifecycleReady = verification.status === 'ready'
  const successOutcome = verification.lifecycleOutcome === 'complete' || verification.lifecycleOutcome === 'finalized'
  const failureOutcome = verification.lifecycleOutcome === 'failed' || verification.lifecycleOutcome === 'aborted' || verification.lifecycleOutcome === 'cancelled'
  const planKind: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan['planKind'] =
    !lifecycleReady ? 'blocked' : successOutcome ? 'archive_retry_success' : failureOutcome ? 'manual_retry_recovery' : 'blocked'
  const recommendedAction: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan['recommendedAction'] =
    planKind === 'archive_retry_success'
      ? 'archive_retry_success_evidence'
      : planKind === 'manual_retry_recovery'
        ? 'open_manual_retry_recovery_review'
        : verification.retryRunId
          ? 'repair_missing_retry_evidence'
          : 'wait_for_retry_terminal_lifecycle'
  const archivePlanSteps: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan['archivePlanSteps'] =
    planKind === 'archive_retry_success'
      ? [
          'preserve_retry_run_output_evidence',
          'link_retry_messages_and_artifacts',
          'mark_retry_recovery_path_complete',
          'keep_retry_replay_audit_readable',
        ]
      : []
  const recoveryPlanSteps: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan['recoveryPlanSteps'] =
    planKind === 'manual_retry_recovery'
      ? [
          'review_retry_runner_error_evidence',
          'classify_retry_failure_mode',
          'inspect_retry_output_and_artifact_evidence',
          'prepare_operator_retry_recovery_decision',
          'require_human_approval_before_additional_retry',
          'no_auto_retry_from_retry_outcome_plan',
        ]
      : []
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan['checks'] = [
    {
      id: 'retry-lifecycle-completion-verification-ready',
      status: lifecycleReady ? 'pass' : 'fail',
      detail: lifecycleReady
        ? `Retry lifecycle completion verification ${verification.id} is ready.`
        : `Retry lifecycle completion verification ${verification.id} is ${verification.status}.`,
      evidenceId: verification.id,
    },
    {
      id: 'retry-terminal-outcome-present',
      status: verification.lifecycleOutcome ? 'pass' : 'fail',
      detail: verification.lifecycleOutcome
        ? `Retry terminal outcome is ${verification.lifecycleOutcome}.`
        : 'Retry outcome plan requires a retry terminal lifecycle outcome.',
      evidenceId: verification.retryRunId,
    },
    {
      id: 'retry-success-archive-plan-present',
      status: successOutcome ? archivePlanSteps.length > 0 ? 'pass' : 'fail' : 'pass',
      detail: successOutcome
        ? 'Successful retry outcome has an archive evidence plan.'
        : 'Retry success archive plan is not required for a non-success retry outcome.',
      evidenceId: verification.retryRunId,
    },
    {
      id: 'retry-failure-recovery-plan-present',
      status: failureOutcome ? recoveryPlanSteps.length > 0 ? 'pass' : 'fail' : 'pass',
      detail: failureOutcome
        ? 'Failed retry outcome has a manual recovery plan.'
        : 'Retry failure recovery plan is not required for a successful retry outcome.',
      evidenceId: verification.retryRunId,
    },
    {
      id: 'human-approval-required-for-additional-retry',
      status: planKind === 'manual_retry_recovery' ? recoveryPlanSteps.includes('require_human_approval_before_additional_retry') ? 'pass' : 'fail' : 'pass',
      detail: planKind === 'manual_retry_recovery'
        ? 'Any additional retry after retry failure requires human approval.'
        : 'No additional retry is planned for the successful retry archive path.',
      evidenceId: verification.retryRunId,
    },
    {
      id: 'no-runner-retry-during-plan',
      status: 'pass',
      detail: 'Retry outcome planning is read-only and does not retry AgentRunner.',
      evidenceId: verification.retryExecutionAuditEventId,
    },
    {
      id: 'no-queue-lease-mutation-during-plan',
      status: 'pass',
      detail: 'Retry outcome planning does not enqueue runner jobs or mutate task/worker leases.',
      evidenceId: verification.retryExecutionAuditEventId,
    },
    {
      id: 'no-langgraph-execution-during-plan',
      status: 'pass',
      detail: 'Retry outcome planning does not execute LangGraph adapters.',
      evidenceId: verification.retryExecutionAuditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanSchema.parse({
    id: `crcrrlrrop_${verification.retryRunId ?? verification.projectId}`,
    projectId: verification.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    retryLifecycleCompletionVerificationId: verification.id,
    retryLifecycleCompletionVerificationStatus: verification.status,
    retryExecutionAuditEventId: verification.retryExecutionAuditEventId,
    retryExecutionOutboxId: verification.retryExecutionOutboxId,
    retryRunId: verification.retryRunId,
    agentRunStatus: verification.agentRunStatus,
    lifecycleOutcome: verification.lifecycleOutcome,
    recoveryRequired: verification.recoveryRequired,
    outputMessageCount: verification.outputMessageCount,
    outputArtifactCount: verification.outputArtifactCount,
    planKind,
    recommendedAction,
    archivePlanSteps,
    recoveryPlanSteps,
    checks,
    forbiddenRuntimeActions: [
      ...verification.forbiddenRuntimeActions,
      'additional_agentrunner_retry',
      'runner_recovery_auto_retry',
      'runner_recovery_auto_requeue',
    ],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_plan_only_no_mutation',
    evidence: verification.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun(input: {
  recoveryExecutionPlan: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan
  duplicateRecoveryMutationEvent: ProjectEventRow | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun {
  const executionPlanReady = input.recoveryExecutionPlan.status === 'ready'
  const approvalStillApproved = input.recoveryExecutionPlan.recoveryApprovalStatus === 'APPROVED'
  const idempotencyKey = input.recoveryExecutionPlan.recoveryExecutionIdempotencyKey
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey(input.recoveryExecutionPlan.recoveryExecutionIdempotencyKey)
    : null
  const noDuplicate = !input.duplicateRecoveryMutationEvent
  const expectedEffects: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun['expectedEffects'] =
    executionPlanReady && idempotencyKey
      ? [
          { target: 'project_events', effect: 'append_manual_recovery_requested_event', mode: 'future_mutation_only' },
          { target: 'project_event_outbox', effect: 'enqueue_manual_recovery_evidence', mode: 'future_mutation_only' },
          { target: 'agent_runs', effect: 'preserve_failed_run_evidence', mode: 'future_mutation_only' },
          { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
          { target: 'project_tasks', effect: 'no_requeue', mode: 'forbidden' },
          { target: 'worker_leases', effect: 'no_lease_mutation', mode: 'forbidden' },
          { target: 'langgraph_adapter', effect: 'no_langgraph_call', mode: 'forbidden' },
        ]
      : []
  const simulatedWriteOrder: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun['simulatedWriteOrder'] =
    executionPlanReady && idempotencyKey
      ? [
          'verify_recovery_execution_plan_ready',
          'verify_recovery_mutation_idempotency',
          'verify_no_duplicate_recovery_mutation_event',
          'append_manual_recovery_requested_event',
          'enqueue_manual_recovery_evidence',
          'verify_recovery_mutation_dry_run_result',
        ]
      : []
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun['checks'] = [
    {
      id: 'recovery-execution-plan-ready',
      status: executionPlanReady ? 'pass' : 'fail',
      detail: executionPlanReady
        ? `Recovery execution plan ${input.recoveryExecutionPlan.id} is ready.`
        : `Recovery execution plan ${input.recoveryExecutionPlan.id} is ${input.recoveryExecutionPlan.status}.`,
      evidenceId: input.recoveryExecutionPlan.id,
    },
    {
      id: 'recovery-approval-still-approved',
      status: approvalStillApproved ? 'pass' : 'fail',
      detail: approvalStillApproved
        ? `Recovery approval ${input.recoveryExecutionPlan.recoveryApprovalId} is still APPROVED.`
        : 'Recovery mutation dry-run requires an APPROVED recovery approval.',
      evidenceId: input.recoveryExecutionPlan.recoveryApprovalId,
    },
    {
      id: 'recovery-mutation-idempotency-key-present',
      status: idempotencyKey ? 'pass' : 'fail',
      detail: idempotencyKey
        ? `Recovery mutation dry-run idempotency key ${idempotencyKey} is deterministic.`
        : 'Recovery mutation dry-run idempotency key is unavailable until the execution plan is ready.',
      evidenceId: input.recoveryExecutionPlan.recoveryApprovalId,
    },
    {
      id: 'no-duplicate-recovery-mutation-event',
      status: noDuplicate ? 'pass' : 'fail',
      detail: noDuplicate
        ? 'No existing recovery mutation event uses this idempotency key.'
        : `Recovery mutation event ${input.duplicateRecoveryMutationEvent?.id} already uses this idempotency key.`,
      evidenceId: input.duplicateRecoveryMutationEvent?.id ?? null,
    },
    {
      id: 'expected-effects-declared',
      status: expectedEffects.length > 0 ? 'pass' : 'fail',
      detail: expectedEffects.length > 0
        ? 'Dry-run declares future mutation effects and forbidden runtime effects.'
        : 'Dry-run cannot declare future mutation effects until the execution plan is ready.',
      evidenceId: input.recoveryExecutionPlan.id,
    },
    {
      id: 'no-runner-retry-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not call AgentRunner or retry the failed run.',
      evidenceId: input.recoveryExecutionPlan.runId,
    },
    {
      id: 'no-queue-lease-mutation-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not requeue tasks or mutate task/worker leases.',
      evidenceId: input.recoveryExecutionPlan.recoveryApprovalId,
    },
    {
      id: 'no-langgraph-execution-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not call LangGraph or remote runner adapters.',
      evidenceId: input.recoveryExecutionPlan.recoveryApprovalId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRunSchema.parse({
    id: `crcrrlrmdr_${input.recoveryExecutionPlan.id}`,
    projectId: input.recoveryExecutionPlan.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    recoveryExecutionPlanId: input.recoveryExecutionPlan.id,
    recoveryExecutionPlanStatus: input.recoveryExecutionPlan.status,
    recoveryApprovalId: input.recoveryExecutionPlan.recoveryApprovalId,
    recoveryApprovalStatus: input.recoveryExecutionPlan.recoveryApprovalStatus,
    recoveryPlanId: input.recoveryExecutionPlan.recoveryPlanId,
    lifecycleCompletionVerificationId: input.recoveryExecutionPlan.lifecycleCompletionVerificationId,
    runId: input.recoveryExecutionPlan.runId,
    recoveryMutationIdempotencyKey: idempotencyKey,
    duplicateRecoveryMutationEventId: input.duplicateRecoveryMutationEvent?.id ?? null,
    expectedEffects,
    simulatedWriteOrder,
    checks,
    forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(),
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run_only_no_retry',
    evidence: input.recoveryExecutionPlan.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification(input: {
  dryRun: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun
  auditEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification {
  const payload = input.auditEvent?.payload
  const recoveryMutationDryRunId = stringPayload(payload, 'recoveryMutationDryRunId') ?? input.dryRun.id
  const recoveryMutationIdempotencyKey = stringPayload(payload, 'recoveryMutationIdempotencyKey') ?? input.dryRun.recoveryMutationIdempotencyKey
  const recoveryExecutionPlanId = stringPayload(payload, 'recoveryExecutionPlanId') ?? input.dryRun.recoveryExecutionPlanId
  const recoveryApprovalId = stringPayload(payload, 'recoveryApprovalId') ?? input.dryRun.recoveryApprovalId
  const recoveryPlanId = stringPayload(payload, 'recoveryPlanId') ?? input.dryRun.recoveryPlanId
  const lifecycleCompletionVerificationId = stringPayload(payload, 'lifecycleCompletionVerificationId') ?? input.dryRun.lifecycleCompletionVerificationId
  const runId = stringPayload(payload, 'runId') ?? input.dryRun.runId
  const forbiddenRuntimeActions = readPayloadStringArray(payload, 'forbiddenRuntimeActions')
  const expectedEffects = payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).expectedEffects)
    ? (payload as Record<string, unknown>).expectedEffects as unknown[]
    : []
  const runnerRetryForbidden = forbiddenRuntimeActions.includes('agentrunner_retry')
  const queueLeaseForbidden = ['runner_recovery_auto_requeue', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation'].every((action) => forbiddenRuntimeActions.includes(action))
  const langGraphForbidden = forbiddenRuntimeActions.includes('langgraph_adapter')
  const payloadComplete = Boolean(
    recoveryMutationDryRunId
    && recoveryMutationIdempotencyKey
    && recoveryExecutionPlanId
    && recoveryApprovalId
    && recoveryPlanId
    && lifecycleCompletionVerificationId
    && runId
    && expectedEffects.length > 0
    && forbiddenRuntimeActions.length > 0
    && stringPayload(payload, 'executionPolicy') === 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_intent_only_no_retry'
  )
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification['checks'] = [
    {
      id: 'recovery-mutation-audit-event-present',
      status: input.auditEvent ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Recovery mutation audit event ${input.auditEvent.id} exists.`
        : 'Recovery mutation audit event is required.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'recovery-mutation-audit-event-type-valid',
      status: input.auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT ? 'pass' : 'fail',
      detail: input.auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT
        ? `Audit event type is ${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT}.`
        : `Audit event ${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT} is required.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'recovery-mutation-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Recovery mutation outbox ${input.outbox.id} exists.`
        : 'Recovery mutation replay outbox evidence is required.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'recovery-mutation-payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Recovery mutation payload includes dry-run, idempotency, plan, approval, recovery plan, lifecycle verification, run, expected effects, forbidden actions, and policy.'
        : 'Recovery mutation payload is missing required fields.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports lifecycle recovery mutation evidence executed.'
        : `Graph projection is ${input.graphProjectionStatus}, not executed.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'runner-retry-still-forbidden',
      status: runnerRetryForbidden ? 'pass' : 'fail',
      detail: runnerRetryForbidden
        ? 'AgentRunner retry remains forbidden after recovery intent evidence.'
        : 'AgentRunner retry must remain forbidden after recovery intent evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'queue-lease-still-forbidden',
      status: queueLeaseForbidden ? 'pass' : 'fail',
      detail: queueLeaseForbidden
        ? 'Queue requeue, runner queue, task lease, and worker lease mutations remain forbidden after recovery intent evidence.'
        : 'Queue requeue, runner queue, task lease, and worker lease mutations must remain forbidden after recovery intent evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden after recovery intent evidence.'
        : 'LangGraph adapter execution must remain forbidden after recovery intent evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerificationSchema.parse({
    id: `crcrrlrpmv_${input.dryRun.id}`,
    projectId: input.dryRun.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    recoveryMutationDryRunId,
    recoveryMutationDryRunStatus: input.auditEvent ? 'ready' : input.dryRun.status,
    recoveryMutationIdempotencyKey,
    recoveryExecutionPlanId,
    recoveryApprovalId,
    recoveryApprovalStatus: input.dryRun.recoveryApprovalStatus,
    recoveryPlanId,
    lifecycleCompletionVerificationId,
    runId,
    auditEventId: input.auditEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_post_mutation_verify_only_no_retry',
    evidence: [
      ...input.dryRun.evidence,
      ...(input.auditEvent ? [{ kind: 'handoff' as const, id: input.auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT }] : []),
      ...(input.outbox ? [{ kind: 'handoff' as const, id: input.outbox.id, label: 'project_replay outbox' }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan(
  verification: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification,
): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan {
  const verificationReady = verification.status === 'ready'
  const auditEventPresent = Boolean(verification.auditEventId)
  const outboxPresent = Boolean(verification.outboxId)
  const runIdPresent = Boolean(verification.runId)
  const idempotencyKey = verificationReady && verification.auditEventId
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionIdempotencyKey(verification.auditEventId)
    : null
  const runnerRetryForbidden = verification.forbiddenRuntimeActions.includes('agentrunner_retry')
  const queueLeaseForbidden = ['runner_recovery_auto_requeue', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation'].every((action) => (
    verification.forbiddenRuntimeActions.includes(action)
  ))
  const langGraphForbidden = verification.forbiddenRuntimeActions.includes('langgraph_adapter')
  const retryExecutionSteps: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan['retryExecutionSteps'] =
    idempotencyKey && runIdPresent
      ? [
          'verify_recovery_intent_evidence_ready',
          'derive_retry_execution_idempotency_key',
          'load_failed_run_context',
          'prepare_runner_retry_request',
          'require_operator_confirm_retry_execution',
          'require_separate_retry_mutation_gate',
          'preserve_original_failure_evidence',
        ]
      : []
  const writeOrder: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan['writeOrder'] =
    idempotencyKey
      ? [
          'verify_post_mutation_verification_ready',
          'verify_recovery_intent_audit_and_outbox',
          'derive_retry_execution_idempotency_key',
          'prepare_future_retry_mutation_inputs',
          'require_separate_retry_mutation_gate',
        ]
      : []
  const rollbackPrerequisites: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan['rollbackPrerequisites'] =
    verificationReady
      ? [
          'original_failed_run_evidence_preserved',
          'recovery_intent_event_preserved',
          'retry_mutation_not_yet_executed',
          'operator_can_abort_before_mutation',
        ]
      : []
  const humanConfirmationPoints: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan['humanConfirmationPoints'] =
    verificationReady
      ? [
          'confirm_retry_reason',
          'confirm_failed_run_context',
          'confirm_no_automatic_requeue',
          'confirm_retry_mutation_gate',
        ]
      : []
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan['checks'] = [
    {
      id: 'post-mutation-verification-ready',
      status: verificationReady ? 'pass' : 'fail',
      detail: verificationReady
        ? `Recovery post-mutation verification ${verification.id} is ready.`
        : `Recovery post-mutation verification ${verification.id} is ${verification.status}.`,
      evidenceId: verification.id,
    },
    {
      id: 'recovery-intent-audit-event-present',
      status: auditEventPresent ? 'pass' : 'fail',
      detail: auditEventPresent
        ? `Recovery intent audit event ${verification.auditEventId} is available for retry planning.`
        : 'Recovery intent audit event is required before retry planning.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'recovery-intent-outbox-present',
      status: outboxPresent ? 'pass' : 'fail',
      detail: outboxPresent
        ? `Recovery intent outbox ${verification.outboxId} is available for retry planning.`
        : 'Recovery intent replay outbox evidence is required before retry planning.',
      evidenceId: verification.outboxId,
    },
    {
      id: 'run-id-present',
      status: runIdPresent ? 'pass' : 'fail',
      detail: runIdPresent
        ? `Failed runner run ${verification.runId} is available for retry planning.`
        : 'Failed runner run id is required before retry planning.',
      evidenceId: verification.runId,
    },
    {
      id: 'retry-execution-idempotency-key-derived',
      status: idempotencyKey ? 'pass' : 'fail',
      detail: idempotencyKey
        ? `Retry execution idempotency key ${idempotencyKey} is deterministic.`
        : 'Retry execution idempotency key is unavailable until recovery intent verification is ready.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'operator-confirmation-required',
      status: humanConfirmationPoints.length > 0 ? 'pass' : 'fail',
      detail: humanConfirmationPoints.length > 0
        ? 'Retry execution plan requires explicit operator confirmation before any mutation gate.'
        : 'Retry execution planning must require operator confirmation.',
      evidenceId: verification.recoveryApprovalId,
    },
    {
      id: 'separate-retry-mutation-gate-required',
      status: writeOrder.includes('require_separate_retry_mutation_gate') ? 'pass' : 'fail',
      detail: writeOrder.includes('require_separate_retry_mutation_gate')
        ? 'Retry execution plan requires a separate future retry mutation gate.'
        : 'Retry execution plan must remain separate from retry mutation.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'no-runner-retry-during-plan',
      status: runnerRetryForbidden ? 'pass' : 'fail',
      detail: runnerRetryForbidden
        ? 'The retry execution plan does not call AgentRunner or retry the failed run.'
        : 'AgentRunner retry must remain forbidden during retry execution planning.',
      evidenceId: verification.runId,
    },
    {
      id: 'no-queue-lease-mutation-during-plan',
      status: queueLeaseForbidden ? 'pass' : 'fail',
      detail: queueLeaseForbidden
        ? 'The retry execution plan does not requeue tasks or mutate runner/task/worker leases.'
        : 'Queue and lease mutations must remain forbidden during retry execution planning.',
      evidenceId: verification.recoveryApprovalId,
    },
    {
      id: 'no-langgraph-execution-during-plan',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'The retry execution plan does not call LangGraph or remote runner adapters.'
        : 'LangGraph execution must remain forbidden during retry execution planning.',
      evidenceId: verification.recoveryApprovalId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlanSchema.parse({
    id: `crcrrlrrep_${verification.id}`,
    projectId: verification.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    postMutationVerificationId: verification.id,
    postMutationVerificationStatus: verification.status,
    recoveryMutationAuditEventId: verification.auditEventId,
    recoveryMutationOutboxId: verification.outboxId,
    recoveryMutationIdempotencyKey: verification.recoveryMutationIdempotencyKey,
    recoveryApprovalId: verification.recoveryApprovalId,
    recoveryPlanId: verification.recoveryPlanId,
    lifecycleCompletionVerificationId: verification.lifecycleCompletionVerificationId,
    runId: verification.runId,
    retryExecutionIdempotencyKey: idempotencyKey,
    targetAction: 'manual_runner_retry_execution',
    retryExecutionSteps,
    writeOrder,
    retryRequest: {
      sourceRunId: verification.runId,
      recoveryApprovalId: verification.recoveryApprovalId,
      recoveryPlanId: verification.recoveryPlanId,
      reason: 'Manual operator retry requires a separate retry mutation gate after verified recovery intent evidence.',
      mode: 'manual_operator_retry_required',
    },
    rollbackPrerequisites,
    humanConfirmationPoints,
    checks,
    allowedRuntimeActions: ['prepare_retry_execution_plan'],
    forbiddenRuntimeActions: verification.forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan_only_no_retry',
    evidence: verification.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun(input: {
  retryExecutionPlan: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan
  duplicateRetryMutationEvent: ProjectEventRow | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun {
  const planReady = input.retryExecutionPlan.status === 'ready'
  const retryExecutionIdempotencyKeyPresent = Boolean(input.retryExecutionPlan.retryExecutionIdempotencyKey)
  const retryMutationIdempotencyKey = input.retryExecutionPlan.retryExecutionIdempotencyKey
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey(input.retryExecutionPlan.retryExecutionIdempotencyKey)
    : null
  const noDuplicate = !input.duplicateRetryMutationEvent
  const retryRequestDeclared = Boolean(input.retryExecutionPlan.retryRequest.sourceRunId && input.retryExecutionPlan.retryRequest.mode === 'manual_operator_retry_required')
  const operatorConfirmationRequired = input.retryExecutionPlan.humanConfirmationPoints.includes('confirm_retry_mutation_gate')
  const expectedEffects: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun['expectedEffects'] =
    planReady && retryMutationIdempotencyKey
      ? [
          { target: 'project_events', effect: 'append_manual_retry_requested_event', mode: 'future_mutation_only' },
          { target: 'project_event_outbox', effect: 'enqueue_manual_retry_request', mode: 'future_mutation_only' },
          { target: 'agent_runs', effect: 'prepare_retry_request', mode: 'future_mutation_only' },
          { target: 'agent_runs', effect: 'preserve_original_failure_evidence', mode: 'future_mutation_only' },
          { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
          { target: 'project_tasks', effect: 'no_requeue', mode: 'forbidden' },
          { target: 'worker_leases', effect: 'no_lease_mutation', mode: 'forbidden' },
          { target: 'langgraph_adapter', effect: 'no_langgraph_call', mode: 'forbidden' },
        ]
      : []
  const simulatedWriteOrder: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun['simulatedWriteOrder'] =
    planReady && retryMutationIdempotencyKey
      ? [
          'verify_retry_execution_plan_ready',
          'verify_retry_mutation_idempotency',
          'verify_no_duplicate_retry_mutation_event',
          'append_manual_retry_requested_event',
          'enqueue_manual_retry_request',
          'verify_retry_mutation_dry_run_result',
        ]
      : []
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun['checks'] = [
    {
      id: 'retry-execution-plan-ready',
      status: planReady ? 'pass' : 'fail',
      detail: planReady
        ? `Retry execution plan ${input.retryExecutionPlan.id} is ready.`
        : `Retry execution plan ${input.retryExecutionPlan.id} is ${input.retryExecutionPlan.status}.`,
      evidenceId: input.retryExecutionPlan.id,
    },
    {
      id: 'retry-execution-idempotency-key-present',
      status: retryExecutionIdempotencyKeyPresent ? 'pass' : 'fail',
      detail: retryExecutionIdempotencyKeyPresent
        ? `Retry execution idempotency key ${input.retryExecutionPlan.retryExecutionIdempotencyKey} is present.`
        : 'Retry execution idempotency key is required before dry-run.',
      evidenceId: input.retryExecutionPlan.recoveryMutationAuditEventId,
    },
    {
      id: 'retry-mutation-idempotency-key-present',
      status: retryMutationIdempotencyKey ? 'pass' : 'fail',
      detail: retryMutationIdempotencyKey
        ? `Retry mutation dry-run idempotency key ${retryMutationIdempotencyKey} is deterministic.`
        : 'Retry mutation dry-run idempotency key is unavailable until retry execution plan is ready.',
      evidenceId: input.retryExecutionPlan.recoveryMutationAuditEventId,
    },
    {
      id: 'no-duplicate-retry-mutation-event',
      status: noDuplicate ? 'pass' : 'fail',
      detail: noDuplicate
        ? 'No existing retry mutation event uses this idempotency key.'
        : `Retry mutation event ${input.duplicateRetryMutationEvent?.id} already uses this idempotency key.`,
      evidenceId: input.duplicateRetryMutationEvent?.id ?? null,
    },
    {
      id: 'retry-request-declared',
      status: retryRequestDeclared ? 'pass' : 'fail',
      detail: retryRequestDeclared
        ? 'Dry-run has a manual retry request with source run context.'
        : 'Dry-run requires a manual retry request with source run context.',
      evidenceId: input.retryExecutionPlan.runId,
    },
    {
      id: 'expected-effects-declared',
      status: expectedEffects.length > 0 ? 'pass' : 'fail',
      detail: expectedEffects.length > 0
        ? 'Dry-run declares future retry mutation effects and forbidden runtime effects.'
        : 'Dry-run cannot declare future retry mutation effects until retry execution plan is ready.',
      evidenceId: input.retryExecutionPlan.id,
    },
    {
      id: 'operator-confirmation-still-required',
      status: operatorConfirmationRequired ? 'pass' : 'fail',
      detail: operatorConfirmationRequired
        ? 'Operator confirmation remains required before any retry mutation gate.'
        : 'Operator confirmation must remain required before any retry mutation gate.',
      evidenceId: input.retryExecutionPlan.recoveryApprovalId,
    },
    {
      id: 'no-runner-retry-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not call AgentRunner or retry the failed run.',
      evidenceId: input.retryExecutionPlan.runId,
    },
    {
      id: 'no-queue-lease-mutation-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not requeue tasks or mutate runner/task/worker leases.',
      evidenceId: input.retryExecutionPlan.recoveryApprovalId,
    },
    {
      id: 'no-langgraph-execution-during-dry-run',
      status: 'pass',
      detail: 'The dry-run does not call LangGraph or remote runner adapters.',
      evidenceId: input.retryExecutionPlan.recoveryApprovalId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRunSchema.parse({
    id: `crcrrlrrmdr_${input.retryExecutionPlan.id}`,
    projectId: input.retryExecutionPlan.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    retryExecutionPlanId: input.retryExecutionPlan.id,
    retryExecutionPlanStatus: input.retryExecutionPlan.status,
    retryExecutionIdempotencyKey: input.retryExecutionPlan.retryExecutionIdempotencyKey,
    retryMutationIdempotencyKey,
    duplicateRetryMutationEventId: input.duplicateRetryMutationEvent?.id ?? null,
    recoveryMutationAuditEventId: input.retryExecutionPlan.recoveryMutationAuditEventId,
    recoveryMutationOutboxId: input.retryExecutionPlan.recoveryMutationOutboxId,
    recoveryApprovalId: input.retryExecutionPlan.recoveryApprovalId,
    recoveryPlanId: input.retryExecutionPlan.recoveryPlanId,
    lifecycleCompletionVerificationId: input.retryExecutionPlan.lifecycleCompletionVerificationId,
    runId: input.retryExecutionPlan.runId,
    expectedEffects,
    simulatedWriteOrder,
    checks,
    forbiddenRuntimeActions: input.retryExecutionPlan.forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run_only_no_retry',
    evidence: input.retryExecutionPlan.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification(input: {
  dryRun: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun
  auditEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification {
  const payload = input.auditEvent?.payload
  const retryMutationDryRunId = stringPayload(payload, 'retryMutationDryRunId') ?? input.dryRun.id
  const retryMutationIdempotencyKey = stringPayload(payload, 'retryMutationIdempotencyKey') ?? input.dryRun.retryMutationIdempotencyKey
  const retryExecutionPlanId = stringPayload(payload, 'retryExecutionPlanId') ?? input.dryRun.retryExecutionPlanId
  const retryExecutionIdempotencyKey = stringPayload(payload, 'retryExecutionIdempotencyKey') ?? input.dryRun.retryExecutionIdempotencyKey
  const recoveryMutationAuditEventId = stringPayload(payload, 'recoveryMutationAuditEventId') ?? input.dryRun.recoveryMutationAuditEventId
  const recoveryMutationOutboxId = stringPayload(payload, 'recoveryMutationOutboxId') ?? input.dryRun.recoveryMutationOutboxId
  const recoveryApprovalId = stringPayload(payload, 'recoveryApprovalId') ?? input.dryRun.recoveryApprovalId
  const recoveryPlanId = stringPayload(payload, 'recoveryPlanId') ?? input.dryRun.recoveryPlanId
  const lifecycleCompletionVerificationId = stringPayload(payload, 'lifecycleCompletionVerificationId') ?? input.dryRun.lifecycleCompletionVerificationId
  const runId = stringPayload(payload, 'runId') ?? input.dryRun.runId
  const forbiddenRuntimeActions = readPayloadStringArray(payload, 'forbiddenRuntimeActions')
  const expectedEffects = payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).expectedEffects)
    ? (payload as Record<string, unknown>).expectedEffects as unknown[]
    : []
  const runnerRetryForbidden = forbiddenRuntimeActions.includes('agentrunner_retry')
  const queueLeaseForbidden = ['runner_recovery_auto_requeue', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation'].every((action) => forbiddenRuntimeActions.includes(action))
  const langGraphForbidden = forbiddenRuntimeActions.includes('langgraph_adapter')
  const payloadComplete = Boolean(
    retryMutationDryRunId
    && retryMutationIdempotencyKey
    && retryExecutionPlanId
    && retryExecutionIdempotencyKey
    && recoveryMutationAuditEventId
    && recoveryMutationOutboxId
    && recoveryApprovalId
    && recoveryPlanId
    && lifecycleCompletionVerificationId
    && runId
    && expectedEffects.length > 0
    && forbiddenRuntimeActions.length > 0
    && stringPayload(payload, 'executionPolicy') === 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry'
  )
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification['checks'] = [
    {
      id: 'retry-mutation-audit-event-present',
      status: input.auditEvent ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Retry mutation audit event ${input.auditEvent.id} exists.`
        : 'Retry mutation audit event is required.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'retry-mutation-audit-event-type-valid',
      status: input.auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT ? 'pass' : 'fail',
      detail: input.auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT
        ? `Audit event type is ${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT}.`
        : `Audit event ${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT} is required.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'retry-mutation-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Retry mutation outbox ${input.outbox.id} exists.`
        : 'Retry mutation replay outbox evidence is required.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'retry-mutation-payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Retry mutation payload includes dry-run, idempotency, plan, recovery evidence, run, expected effects, forbidden actions, and policy.'
        : 'Retry mutation payload is missing required fields.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports lifecycle recovery retry mutation evidence executed.'
        : `Graph projection is ${input.graphProjectionStatus}, not executed.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'runner-retry-still-forbidden',
      status: runnerRetryForbidden ? 'pass' : 'fail',
      detail: runnerRetryForbidden
        ? 'AgentRunner retry remains forbidden after retry intent evidence.'
        : 'AgentRunner retry must remain forbidden after retry intent evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'queue-lease-still-forbidden',
      status: queueLeaseForbidden ? 'pass' : 'fail',
      detail: queueLeaseForbidden
        ? 'Queue requeue, runner queue, task lease, and worker lease mutations remain forbidden after retry intent evidence.'
        : 'Queue requeue, runner queue, task lease, and worker lease mutations must remain forbidden after retry intent evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden after retry intent evidence.'
        : 'LangGraph adapter execution must remain forbidden after retry intent evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerificationSchema.parse({
    id: `crcrrlrrpmv_${input.dryRun.id}`,
    projectId: input.dryRun.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    retryMutationDryRunId,
    retryMutationDryRunStatus: input.auditEvent ? 'ready' : input.dryRun.status,
    retryMutationIdempotencyKey,
    retryExecutionPlanId,
    retryExecutionIdempotencyKey,
    recoveryMutationAuditEventId,
    recoveryMutationOutboxId,
    recoveryApprovalId,
    recoveryPlanId,
    lifecycleCompletionVerificationId,
    runId,
    auditEventId: input.auditEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_mutation_verify_only_no_retry',
    evidence: [
      ...input.dryRun.evidence,
      ...(input.auditEvent ? [{ kind: 'handoff' as const, id: input.auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT }] : []),
      ...(input.outbox ? [{ kind: 'handoff' as const, id: input.outbox.id, label: 'project_replay outbox' }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate(input: {
  retryPostMutationVerification: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate {
  const verification = input.retryPostMutationVerification
  const runnerRetryForbidden = verification.forbiddenRuntimeActions.includes('agentrunner_retry')
  const queueLeaseForbidden = ['runner_recovery_auto_requeue', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation'].every((action) =>
    verification.forbiddenRuntimeActions.includes(action),
  )
  const langGraphForbidden = verification.forbiddenRuntimeActions.includes('langgraph_adapter')
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate['checks'] = [
    {
      id: 'retry-post-mutation-verification-ready',
      status: verification.status === 'ready' ? 'pass' : 'fail',
      detail: verification.status === 'ready'
        ? `Retry post-mutation verification ${verification.id} is ready.`
        : `Retry post-mutation verification ${verification.id} is ${verification.status}.`,
      evidenceId: verification.id,
    },
    {
      id: 'retry-intent-audit-event-present',
      status: verification.auditEventId ? 'pass' : 'fail',
      detail: verification.auditEventId
        ? `Retry intent audit event ${verification.auditEventId} is present.`
        : 'Retry execution gate requires retry intent audit evidence.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'retry-intent-outbox-present',
      status: verification.outboxId ? 'pass' : 'fail',
      detail: verification.outboxId
        ? `Retry intent outbox ${verification.outboxId} is present.`
        : 'Retry execution gate requires retry intent outbox evidence.',
      evidenceId: verification.outboxId,
    },
    {
      id: 'retry-execution-plan-present',
      status: verification.retryExecutionPlanId ? 'pass' : 'fail',
      detail: verification.retryExecutionPlanId
        ? `Retry execution plan ${verification.retryExecutionPlanId} is present.`
        : 'Retry execution gate requires a retry execution plan.',
      evidenceId: verification.retryExecutionPlanId,
    },
    {
      id: 'retry-execution-idempotency-key-present',
      status: verification.retryExecutionIdempotencyKey ? 'pass' : 'fail',
      detail: verification.retryExecutionIdempotencyKey
        ? `Retry execution idempotency key ${verification.retryExecutionIdempotencyKey} is present.`
        : 'Retry execution gate requires a retry execution idempotency key.',
      evidenceId: verification.retryExecutionPlanId,
    },
    {
      id: 'failed-run-context-present',
      status: verification.runId ? 'pass' : 'fail',
      detail: verification.runId
        ? `Failed run context ${verification.runId} is preserved for retry execution.`
        : 'Retry execution gate requires failed run context.',
      evidenceId: verification.runId,
    },
    {
      id: 'operator-review-required',
      status: 'pass',
      detail: 'Retry execution entry remains operator-reviewed; this gate does not execute the retry.',
      evidenceId: verification.id,
    },
    {
      id: 'runner-retry-still-forbidden',
      status: runnerRetryForbidden ? 'pass' : 'fail',
      detail: runnerRetryForbidden
        ? 'AgentRunner retry remains forbidden at the execution gate.'
        : 'AgentRunner retry must remain forbidden until the dedicated execution adapter gate.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'queue-lease-still-forbidden',
      status: queueLeaseForbidden ? 'pass' : 'fail',
      detail: queueLeaseForbidden
        ? 'Queue requeue, runner queue, task lease, and worker lease mutations remain forbidden at the execution gate.'
        : 'Queue and lease mutations must remain forbidden until the dedicated execution adapter gate.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden at the execution gate.'
        : 'LangGraph adapter execution must remain forbidden until the dedicated execution adapter gate.',
      evidenceId: verification.auditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGateSchema.parse({
    id: `crcrrlrreg_${verification.id}`,
    projectId: verification.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    canEnterRetryExecutionGate: blockedReasons.length === 0,
    issueCount: blockedReasons.length,
    blockedReasons,
    retryPostMutationVerificationId: verification.id,
    retryPostMutationVerificationStatus: verification.status,
    retryMutationAuditEventId: verification.auditEventId,
    retryMutationOutboxId: verification.outboxId,
    retryMutationIdempotencyKey: verification.retryMutationIdempotencyKey,
    retryExecutionPlanId: verification.retryExecutionPlanId,
    retryExecutionIdempotencyKey: verification.retryExecutionIdempotencyKey,
    recoveryMutationAuditEventId: verification.recoveryMutationAuditEventId,
    recoveryMutationOutboxId: verification.recoveryMutationOutboxId,
    recoveryApprovalId: verification.recoveryApprovalId,
    recoveryPlanId: verification.recoveryPlanId,
    lifecycleCompletionVerificationId: verification.lifecycleCompletionVerificationId,
    runId: verification.runId,
    targetAction: 'manual_runner_retry_execution',
    targetEndpoint: '/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions',
    allowedRuntimeActions: ['operator_review_retry_execution_gate'],
    forbiddenRuntimeActions: verification.forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_gate_only_no_retry',
    checks,
    evidence: verification.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan(input: {
  projectId: string
  approval: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan {
  const approvalApproved = input.approval?.approvalStatus === 'APPROVED'
  const manualRecoveryPlanReady =
    input.approval?.recoveryPlanStatus === 'ready' && input.approval.recoveryPlanKind === 'manual_recovery'
  const manualRecoveryRequired = input.approval?.recoveryRequired === true
  const runIdPresent = Boolean(input.approval?.runId)
  const idempotencyKey = approvalApproved && input.approval
    ? checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionIdempotencyKey(input.approval.recoveryPlanId, input.approval.approvalId)
    : null
  const plannedRecoverySteps: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan['plannedRecoverySteps'] =
    approvalApproved && manualRecoveryPlanReady && manualRecoveryRequired && runIdPresent
      ? [
          'review_runner_error_evidence',
          'classify_failure_mode',
          'confirm_operator_recovery_decision',
          'preserve_original_run_evidence',
          'prepare_retry_request_for_future_gate',
          'require_separate_mutation_gate',
          'verify_no_auto_retry_from_execution_plan',
        ]
      : []
  const writeOrder: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan['writeOrder'] =
    idempotencyKey
      ? [
          'verify_recovery_approval_approved',
          'verify_manual_recovery_plan_ready',
          'derive_recovery_execution_idempotency_key',
          'prepare_future_recovery_mutation_inputs',
          'require_separate_recovery_mutation_gate',
        ]
      : []
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan['checks'] = [
    {
      id: 'recovery-approval-approved',
      status: approvalApproved ? 'pass' : 'fail',
      detail: input.approval
        ? approvalApproved
          ? `Recovery approval ${input.approval.approvalId} is APPROVED.`
          : `Recovery approval ${input.approval.approvalId} is ${input.approval.approvalStatus}, not APPROVED.`
        : 'A recovery approval is required before generating a recovery execution plan.',
      evidenceId: input.approval?.approvalId ?? null,
    },
    {
      id: 'manual-recovery-plan-ready',
      status: manualRecoveryPlanReady ? 'pass' : 'fail',
      detail: manualRecoveryPlanReady
        ? `Manual recovery plan ${input.approval?.recoveryPlanId} is ready.`
        : 'Recovery execution planning requires a ready manual recovery plan.',
      evidenceId: input.approval?.recoveryPlanId ?? null,
    },
    {
      id: 'manual-recovery-required',
      status: manualRecoveryRequired ? 'pass' : 'fail',
      detail: manualRecoveryRequired
        ? 'The runner lifecycle outcome requires manual recovery.'
        : 'Recovery execution planning is blocked unless manual recovery is required.',
      evidenceId: input.approval?.lifecycleCompletionVerificationId ?? null,
    },
    {
      id: 'recovery-run-id-present',
      status: runIdPresent ? 'pass' : 'fail',
      detail: runIdPresent
        ? `Failed runner run ${input.approval?.runId} is linked to the recovery approval.`
        : 'A failed runner run id is required before planning recovery execution.',
      evidenceId: input.approval?.runId ?? null,
    },
    {
      id: 'recovery-execution-idempotency-key-derived',
      status: idempotencyKey ? 'pass' : 'fail',
      detail: idempotencyKey
        ? `Recovery execution idempotency key ${idempotencyKey} is deterministic.`
        : 'Recovery execution idempotency key cannot be derived until approval is APPROVED.',
      evidenceId: input.approval?.approvalId ?? null,
    },
    {
      id: 'separate-mutation-gate-required',
      status: 'pass',
      detail: 'This gate only prepares a recovery execution plan; a later mutation gate is required for any retry.',
      evidenceId: input.approval?.approvalId ?? null,
    },
    {
      id: 'no-runner-retry-during-execution-plan',
      status: 'pass',
      detail: 'The execution plan gate does not call AgentRunner or retry the failed run.',
      evidenceId: input.approval?.runId ?? null,
    },
    {
      id: 'no-queue-lease-mutation-during-execution-plan',
      status: 'pass',
      detail: 'The execution plan gate does not requeue tasks or mutate task/worker leases.',
      evidenceId: input.approval?.approvalId ?? null,
    },
    {
      id: 'no-langgraph-execution-during-execution-plan',
      status: 'pass',
      detail: 'The execution plan gate does not call LangGraph or any remote runner adapter.',
      evidenceId: input.approval?.approvalId ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)
  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlanSchema.parse({
    id: input.approval ? `crcrrlrep_${input.approval.recoveryPlanId}` : `crcrrlrep_${input.projectId}`,
    projectId: input.projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    recoveryApprovalId: input.approval?.approvalId ?? null,
    recoveryApprovalStatus: input.approval?.approvalStatus ?? null,
    recoveryApprovalVersion: input.approval?.approvalVersion ?? null,
    recoveryPlanId: input.approval?.recoveryPlanId ?? null,
    recoveryPlanStatus: input.approval?.recoveryPlanStatus ?? null,
    recoveryPlanKind: input.approval?.recoveryPlanKind ?? null,
    lifecycleCompletionVerificationId: input.approval?.lifecycleCompletionVerificationId ?? null,
    runId: input.approval?.runId ?? null,
    recoveryRequired: input.approval?.recoveryRequired ?? false,
    recoveryExecutionIdempotencyKey: idempotencyKey,
    targetAction: 'manual_runner_lifecycle_recovery',
    plannedRecoverySteps,
    writeOrder,
    checks,
    allowedRuntimeActions: ['prepare_recovery_execution_plan'],
    forbiddenRuntimeActions: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(),
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan_only_no_retry',
    evidence: [
      ...(input.approval ? [
        { kind: 'approval' as const, id: input.approval.approvalId, label: 'Recovery approval' },
        { kind: 'run' as const, id: input.approval.runId, label: 'Runner lifecycle run' },
      ] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan(
  lifecycle: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification,
): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan {
  const lifecycleReady = lifecycle.status === 'ready'
  const terminalOutcomePresent = Boolean(lifecycle.lifecycleOutcome)
  const planKind = !lifecycleReady
    ? 'blocked'
    : lifecycle.recoveryRequired
      ? 'manual_recovery'
      : 'archive_success'
  const recommendedAction = !lifecycleReady
    ? terminalOutcomePresent ? 'repair_missing_evidence' : 'wait_for_terminal_lifecycle'
    : lifecycle.recoveryRequired
      ? 'open_manual_recovery_review'
      : 'archive_run_evidence'
  const archivePlanSteps: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan['archivePlanSteps'] =
    planKind === 'archive_success'
      ? ['preserve_run_output_evidence', 'link_messages_and_artifacts', 'mark_resume_path_complete', 'keep_replay_audit_readable']
      : []
  const recoveryPlanSteps: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan['recoveryPlanSteps'] =
    planKind === 'manual_recovery'
      ? ['review_runner_error_evidence', 'classify_failure_mode', 'inspect_output_and_artifact_evidence', 'prepare_operator_recovery_decision', 'require_human_approval_before_retry', 'no_auto_retry_from_plan']
      : []
  const successArchivePlanPresent = planKind !== 'archive_success' || archivePlanSteps.length > 0
  const failureRecoveryPlanPresent = planKind !== 'manual_recovery' || recoveryPlanSteps.length > 0
  const humanApprovalRequiredForRetry = planKind !== 'manual_recovery' || recoveryPlanSteps.includes('require_human_approval_before_retry')
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan['checks'] = [
    {
      id: 'lifecycle-completion-verification-ready',
      status: lifecycleReady ? 'pass' : 'fail',
      detail: lifecycleReady
        ? `Lifecycle completion verification ${lifecycle.id} is ready.`
        : 'Lifecycle completion verification must be ready before a recovery plan can be trusted.',
      evidenceId: lifecycle.id,
    },
    {
      id: 'terminal-outcome-present',
      status: terminalOutcomePresent ? 'pass' : 'fail',
      detail: terminalOutcomePresent
        ? `Terminal lifecycle outcome is ${lifecycle.lifecycleOutcome}.`
        : 'A terminal lifecycle outcome is required before generating archive or recovery plan steps.',
      evidenceId: lifecycle.runId,
    },
    {
      id: 'success-archive-plan-present',
      status: successArchivePlanPresent ? 'pass' : 'fail',
      detail: successArchivePlanPresent
        ? planKind === 'archive_success' ? 'Successful terminal run has an archive evidence plan.' : 'Archive plan is not required for this lifecycle outcome.'
        : 'Successful terminal run requires an archive evidence plan.',
      evidenceId: lifecycle.runId,
    },
    {
      id: 'failure-recovery-plan-present',
      status: failureRecoveryPlanPresent ? 'pass' : 'fail',
      detail: failureRecoveryPlanPresent
        ? planKind === 'manual_recovery' ? 'Failed terminal run has a manual recovery plan.' : 'Manual recovery plan is not required for this lifecycle outcome.'
        : 'Failed terminal run requires a manual recovery plan.',
      evidenceId: lifecycle.runId,
    },
    {
      id: 'human-approval-required-for-retry',
      status: humanApprovalRequiredForRetry ? 'pass' : 'fail',
      detail: humanApprovalRequiredForRetry
        ? 'Any future retry remains behind human approval.'
        : 'Manual recovery plans must require human approval before any retry.',
      evidenceId: lifecycle.runId,
    },
    {
      id: 'no-runner-retry-during-plan',
      status: 'pass',
      detail: 'Recovery planning is read-only and does not retry AgentRunner.',
      evidenceId: lifecycle.runnerExecutionAuditEventId,
    },
    {
      id: 'no-queue-lease-mutation-during-plan',
      status: 'pass',
      detail: 'Recovery planning does not enqueue runner jobs or mutate task/worker leases.',
      evidenceId: lifecycle.runnerExecutionAuditEventId,
    },
    {
      id: 'no-langgraph-execution-during-plan',
      status: 'pass',
      detail: 'Recovery planning does not execute LangGraph adapters.',
      evidenceId: lifecycle.runnerExecutionAuditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanSchema.parse({
    id: `crcrrlrp_${lifecycle.runId ?? lifecycle.projectId}`,
    projectId: lifecycle.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    lifecycleCompletionVerificationId: lifecycle.id,
    lifecycleCompletionVerificationStatus: lifecycle.status,
    runnerExecutionAuditEventId: lifecycle.runnerExecutionAuditEventId,
    runnerExecutionOutboxId: lifecycle.runnerExecutionOutboxId,
    runId: lifecycle.runId,
    agentRunStatus: lifecycle.agentRunStatus,
    lifecycleOutcome: lifecycle.lifecycleOutcome,
    recoveryRequired: lifecycle.recoveryRequired,
    outputMessageCount: lifecycle.outputMessageCount,
    outputArtifactCount: lifecycle.outputArtifactCount,
    planKind,
    recommendedAction,
    archivePlanSteps,
    recoveryPlanSteps,
    checks,
    forbiddenRuntimeActions: [
      ...lifecycle.forbiddenRuntimeActions,
      'runner_recovery_auto_retry',
      'runner_recovery_auto_requeue',
    ],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_lifecycle_recovery_plan_only_no_mutation',
    evidence: lifecycle.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification(input: {
  postExecutionVerification: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification
  agentRun: AgentRunRow | null
  outputMessages: MessageRow[]
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification {
  const runStatus = input.agentRun?.status ?? null
  const lifecycleOutcome = runStatus && isTerminalAgentRunStatus(runStatus) ? runStatus : null
  const recoveryRequired = runStatus === 'failed' || runStatus === 'aborted' || runStatus === 'cancelled'
  const outputMessageCount = input.outputMessages.filter((message) => message.role === 'agent' && message.status === 'complete').length
  const outputArtifactCount = input.outputMessages.reduce((sum, message) => sum + countArtifactRefs(message), 0)
  const errorEvidencePresent = Boolean(input.agentRun?.error?.trim())
  const completedOutcome = runStatus === 'complete' || runStatus === 'finalized'
  const outputEvidencePresent = completedOutcome
    ? outputMessageCount > 0 || outputArtifactCount > 0
    : Boolean(lifecycleOutcome && errorEvidencePresent)
  const recoveryEntryAvailable = !recoveryRequired || errorEvidencePresent
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification['checks'] = [
    {
      id: 'post-execution-verification-ready',
      status: input.postExecutionVerification.status === 'ready' ? 'pass' : 'fail',
      detail: input.postExecutionVerification.status === 'ready'
        ? `Post-execution verification ${input.postExecutionVerification.id} is ready.`
        : 'Post-execution verification must be ready before lifecycle completion verification.',
      evidenceId: input.postExecutionVerification.id,
    },
    {
      id: 'agent-run-row-present',
      status: input.agentRun ? 'pass' : 'fail',
      detail: input.agentRun
        ? `Agent run row ${input.agentRun.id} exists with status ${input.agentRun.status}.`
        : 'Agent run row is required for lifecycle completion verification.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'agent-run-terminal',
      status: lifecycleOutcome ? 'pass' : 'fail',
      detail: lifecycleOutcome
        ? `Agent run reached terminal status ${lifecycleOutcome}.`
        : 'Agent run must reach complete, finalized, failed, aborted, or cancelled before lifecycle completion verification is ready.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'agent-run-finished-at-present',
      status: input.agentRun?.finishedAt ? 'pass' : 'fail',
      detail: input.agentRun?.finishedAt
        ? `Agent run finished at ${input.agentRun.finishedAt}.`
        : 'Agent run finishedAt timestamp is required for terminal lifecycle evidence.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'run-output-evidence-present',
      status: outputEvidencePresent ? 'pass' : 'fail',
      detail: outputEvidencePresent
        ? `Run output evidence includes ${outputMessageCount} complete message(s), ${outputArtifactCount} artifact reference(s), and ${errorEvidencePresent ? 'error recovery evidence' : 'no error recovery evidence'}.`
        : 'Completed runs require an output message or artifact reference; failed runs require error recovery evidence.',
      evidenceId: input.outputMessages[0]?.id ?? input.agentRun?.id ?? null,
    },
    {
      id: 'artifact-message-linkage-readable',
      status: outputArtifactCount >= 0 ? 'pass' : 'fail',
      detail: `Artifact linkage scan found ${outputArtifactCount} artifact reference(s) in run messages.`,
      evidenceId: input.outputMessages.find((message) => countArtifactRefs(message) > 0)?.id ?? null,
    },
    {
      id: 'failure-recovery-entry-available',
      status: recoveryEntryAvailable ? 'pass' : 'fail',
      detail: recoveryEntryAvailable
        ? recoveryRequired ? 'Terminal failure state has error evidence for manual recovery.' : 'Successful terminal state does not require failure recovery.'
        : 'Failed, aborted, or cancelled runs require error evidence before recovery can be planned.',
      evidenceId: input.agentRun?.id ?? null,
    },
    {
      id: 'no-runner-retry-during-verify',
      status: 'pass',
      detail: 'Lifecycle completion verification is read-only and does not retry AgentRunner.',
      evidenceId: input.postExecutionVerification.runnerExecutionAuditEventId,
    },
    {
      id: 'no-queue-lease-mutation-during-verify',
      status: 'pass',
      detail: 'Lifecycle completion verification does not enqueue runner jobs or mutate task/worker leases.',
      evidenceId: input.postExecutionVerification.runnerExecutionAuditEventId,
    },
    {
      id: 'no-langgraph-execution-during-verify',
      status: 'pass',
      detail: 'Lifecycle completion verification does not execute LangGraph adapters.',
      evidenceId: input.postExecutionVerification.runnerExecutionAuditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerificationSchema.parse({
    id: `crcrrlcv_${input.postExecutionVerification.checkpointRestoreDecisionId ?? input.postExecutionVerification.projectId}`,
    projectId: input.postExecutionVerification.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    postExecutionVerificationId: input.postExecutionVerification.id,
    postExecutionVerificationStatus: input.postExecutionVerification.status,
    runnerExecutionAuditEventId: input.postExecutionVerification.runnerExecutionAuditEventId,
    runnerExecutionOutboxId: input.postExecutionVerification.runnerExecutionOutboxId,
    runId: input.postExecutionVerification.runId,
    agentRunStatus: runStatus,
    runFinishedAt: input.agentRun?.finishedAt ?? null,
    lifecycleOutcome,
    recoveryRequired,
    outputMessageCount,
    outputArtifactCount,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions: [
      ...input.postExecutionVerification.forbiddenRuntimeActions,
      'agentrunner_retry',
    ],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_lifecycle_completion_verify_only_no_mutation',
    evidence: [
      ...input.postExecutionVerification.evidence,
      ...input.outputMessages.map((message) => ({ kind: 'event' as const, id: message.id, label: 'Run output message' })),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification(input: {
  dryRun: CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun
  dispatchEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification {
  const payload = input.dispatchEvent?.payload
  const dispatchApprovalId = stringPayload(payload, 'dispatchApprovalId')
  const dispatchDryRunId = stringPayload(payload, 'dispatchDryRunId')
  const dispatchIdempotencyKey = stringPayload(payload, 'dispatchIdempotencyKey') ?? input.dryRun.dispatchIdempotencyKey
  const runtimeExecutionPlanId = stringPayload(payload, 'runtimeExecutionPlanId') ?? input.dryRun.runtimeExecutionPlanId
  const checkpointRestoreDecisionId = stringPayload(payload, 'checkpointRestoreDecisionId') ?? input.dryRun.checkpointRestoreDecisionId
  const resumeApprovalId = stringPayload(payload, 'resumeApprovalId') ?? input.dryRun.resumeApprovalId
  const checkpointId = stringPayload(payload, 'checkpointId') ?? input.dryRun.checkpointId
  const forbiddenRuntimeActions = readPayloadStringArray(payload, 'forbiddenRuntimeActions')
  const payloadRecord = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {}
  const payloadComplete = Boolean(
    dispatchApprovalId
    && dispatchDryRunId === input.dryRun.id
    && dispatchIdempotencyKey === input.dryRun.dispatchIdempotencyKey
    && runtimeExecutionPlanId === input.dryRun.runtimeExecutionPlanId
    && checkpointRestoreDecisionId === input.dryRun.checkpointRestoreDecisionId
    && resumeApprovalId === input.dryRun.resumeApprovalId
    && checkpointId === input.dryRun.checkpointId
    && payloadRecord.killSwitchRequired === true
    && payloadRecord.executionPolicy === 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch'
  )
  const runnerDispatchForbidden = forbiddenRuntimeActions.includes('agentrunner_dispatch')
  const runnerQueueForbidden = forbiddenRuntimeActions.includes('runner_queue_mutation')
  const taskWorkerLeaseForbidden = ['task_lease_mutation', 'worker_lease_mutation'].every((action) => forbiddenRuntimeActions.includes(action))
  const langGraphForbidden = forbiddenRuntimeActions.includes('langgraph_adapter')
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification['checks'] = [
    {
      id: 'dispatch-requested-audit-event-present',
      status: input.dispatchEvent ? 'pass' : 'fail',
      detail: input.dispatchEvent
        ? `Runtime resume dispatch requested audit event ${input.dispatchEvent.id} exists.`
        : 'Runtime resume dispatch requested audit event is required.',
      evidenceId: input.dispatchEvent?.id ?? null,
    },
    {
      id: 'dispatch-requested-audit-event-type-valid',
      status: input.dispatchEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT ? 'pass' : 'fail',
      detail: input.dispatchEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT
        ? `Audit event type is ${CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT}.`
        : `Audit event ${CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT} is required.`,
      evidenceId: input.dispatchEvent?.id ?? null,
    },
    {
      id: 'dispatch-requested-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Runtime resume dispatch outbox ${input.outbox.id} exists.`
        : 'Runtime resume dispatch replay outbox evidence is required.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'dispatch-requested-payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Runtime resume dispatch payload includes approval, dry-run, execution plan, checkpoint restore decision, resume approval, checkpoint, idempotency key, kill switch, and intent-only policy.'
        : 'Runtime resume dispatch payload is missing required lineage, kill switch, or intent-only policy fields.',
      evidenceId: input.dispatchEvent?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports runtime resume dispatch intent executed.'
        : `Graph projection is ${input.graphProjectionStatus}, not executed.`,
      evidenceId: input.dispatchEvent?.id ?? null,
    },
    {
      id: 'runner-dispatch-still-forbidden',
      status: runnerDispatchForbidden ? 'pass' : 'fail',
      detail: runnerDispatchForbidden
        ? 'AgentRunner dispatch remains forbidden after dispatch intent evidence.'
        : 'AgentRunner dispatch must remain forbidden after dispatch intent evidence.',
      evidenceId: input.dispatchEvent?.id ?? null,
    },
    {
      id: 'runner-queue-still-forbidden',
      status: runnerQueueForbidden ? 'pass' : 'fail',
      detail: runnerQueueForbidden
        ? 'Runner queue mutation remains forbidden after dispatch intent evidence.'
        : 'Runner queue mutation must remain forbidden after dispatch intent evidence.',
      evidenceId: input.dispatchEvent?.id ?? null,
    },
    {
      id: 'task-worker-lease-still-forbidden',
      status: taskWorkerLeaseForbidden ? 'pass' : 'fail',
      detail: taskWorkerLeaseForbidden
        ? 'Task and worker lease mutations remain forbidden after dispatch intent evidence.'
        : 'Task and worker lease mutations must remain forbidden after dispatch intent evidence.',
      evidenceId: input.dispatchEvent?.id ?? null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden after dispatch intent evidence.'
        : 'LangGraph adapter execution must remain forbidden after dispatch intent evidence.',
      evidenceId: input.dispatchEvent?.id ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)
  const effectiveForbiddenRuntimeActions = forbiddenRuntimeActions.length > 0
    ? forbiddenRuntimeActions
    : checkpointRestoreRuntimeDispatchForbiddenRuntimeActions()

  return CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerificationSchema.parse({
    id: `crcrpdv_${checkpointRestoreDecisionId ?? input.dryRun.projectId}`,
    projectId: input.dryRun.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    dispatchApprovalId,
    dispatchDryRunId,
    dispatchIdempotencyKey,
    runtimeExecutionPlanId,
    checkpointRestoreDecisionId,
    resumeApprovalId,
    checkpointId,
    auditEventId: input.dispatchEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions: effectiveForbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_resume_post_dispatch_verify_only_no_runner_dispatch',
    evidence: [
      ...input.dryRun.evidence,
      ...(input.dispatchEvent ? [{ kind: 'handoff' as const, id: input.dispatchEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT }] : []),
      ...(input.outbox ? [{ kind: 'event' as const, id: input.outbox.id, label: 'Runtime resume dispatch outbox' }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate(input: {
  verification: CheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification
  project: ProjectRow
  conversationId: string | null
  workspaceId: string | null
  triggerMessageId: string | null
  agentId: string | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate {
  const overridePrompt = [
    'Resume checkpoint restore runtime execution from verified dispatch intent.',
    `Project: ${input.project.id}`,
    input.verification.checkpointRestoreDecisionId ? `Checkpoint restore decision: ${input.verification.checkpointRestoreDecisionId}` : null,
    input.verification.runtimeExecutionPlanId ? `Runtime execution plan: ${input.verification.runtimeExecutionPlanId}` : null,
    input.verification.dispatchIdempotencyKey ? `Dispatch idempotency key: ${input.verification.dispatchIdempotencyKey}` : null,
  ].filter((line): line is string => Boolean(line)).join('\n')
  const candidateRunArgs = input.agentId && input.conversationId && input.triggerMessageId
    ? {
        agentId: input.agentId,
        conversationId: input.conversationId,
        triggerMessageId: input.triggerMessageId,
        overridePrompt,
      }
    : null
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate['checks'] = [
    {
      id: 'post-dispatch-verification-ready',
      status: input.verification.status === 'ready' ? 'pass' : 'fail',
      detail: input.verification.status === 'ready'
        ? `Post-dispatch verification ${input.verification.id} is ready.`
        : `Post-dispatch verification ${input.verification.id} is ${input.verification.status}.`,
      evidenceId: input.verification.auditEventId,
    },
    {
      id: 'project-conversation-bound',
      status: input.conversationId ? 'pass' : 'fail',
      detail: input.conversationId
        ? `Project is bound to conversation ${input.conversationId}.`
        : 'Project must be bound to a primary conversation before AgentRunner dispatch.',
      evidenceId: input.conversationId,
    },
    {
      id: 'conversation-workspace-present',
      status: input.workspaceId ? 'pass' : 'fail',
      detail: input.workspaceId
        ? `Conversation workspace ${input.workspaceId} is available for AgentRunner execution.`
        : 'AgentRunner dispatch requires a workspace for the project conversation.',
      evidenceId: input.workspaceId,
    },
    {
      id: 'trigger-message-present',
      status: input.triggerMessageId ? 'pass' : 'fail',
      detail: input.triggerMessageId
        ? `Trigger message ${input.triggerMessageId} is available for AgentRunner.run.`
        : 'AgentRunner dispatch requires an existing user trigger message in the project conversation.',
      evidenceId: input.triggerMessageId,
    },
    {
      id: 'runner-agent-resolved',
      status: input.agentId ? 'pass' : 'fail',
      detail: input.agentId
        ? `Runner agent ${input.agentId} is resolved from the conversation.`
        : 'AgentRunner dispatch requires a concrete agent id from the project conversation.',
      evidenceId: input.agentId,
    },
    {
      id: 'candidate-run-args-complete',
      status: candidateRunArgs ? 'pass' : 'fail',
      detail: candidateRunArgs
        ? 'Candidate AgentRunner.run arguments are complete.'
        : 'Candidate AgentRunner.run arguments are incomplete.',
      evidenceId: input.verification.auditEventId,
    },
    {
      id: 'kill-switch-required',
      status: 'pass',
      detail: 'Runner dispatch remains behind the next mutation gate kill switch.',
      evidenceId: input.verification.auditEventId,
    },
    {
      id: 'no-agentrunner-call-during-gate',
      status: 'pass',
      detail: 'This gate prepares run arguments only and does not call AgentRunner.run.',
      evidenceId: null,
    },
    {
      id: 'no-runner-queue-mutation-during-gate',
      status: 'pass',
      detail: 'This gate does not enqueue BullMQ or native dispatch queue work.',
      evidenceId: null,
    },
    {
      id: 'no-lease-mutation-during-gate',
      status: 'pass',
      detail: 'This gate does not mutate task or worker leases.',
      evidenceId: null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGateSchema.parse({
    id: `crcrrdg_${input.verification.checkpointRestoreDecisionId ?? input.project.id}`,
    projectId: input.project.id,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    postDispatchVerificationId: input.verification.id,
    postDispatchVerificationStatus: input.verification.status,
    dispatchAuditEventId: input.verification.auditEventId,
    dispatchOutboxId: input.verification.outboxId,
    checkpointRestoreDecisionId: input.verification.checkpointRestoreDecisionId,
    runtimeExecutionPlanId: input.verification.runtimeExecutionPlanId,
    resumeApprovalId: input.verification.resumeApprovalId,
    checkpointId: input.verification.checkpointId,
    conversationId: input.conversationId,
    workspaceId: input.workspaceId,
    triggerMessageId: input.triggerMessageId,
    agentId: input.agentId,
    runnerDispatchMode: blockedReasons.length === 0 ? 'agentrunner_run_args_ready' : 'blocked_missing_runtime_inputs',
    candidateRunArgs,
    checks,
    allowedRuntimeActions: ['prepare_agentrunner_run_args'],
    forbiddenRuntimeActions: [
      'agentrunner_run_call',
      'bullmq_agent_run_enqueue',
      'native_dispatch_queue_enqueue',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_gate_only_no_agentrunner_call',
    evidence: [
      ...input.verification.evidence,
      ...(input.conversationId ? [{ kind: 'event' as const, id: input.conversationId, label: 'Project primary conversation' }] : []),
      ...(input.triggerMessageId ? [{ kind: 'event' as const, id: input.triggerMessageId, label: 'AgentRunner trigger message' }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function projectToGraph(input: {
  project: ProjectRow
  tasks: ProjectTaskRow[]
  dependencies: ProjectTaskDependencyRow[]
  approvals: ProjectApprovalRow[]
  checkpoints: ProjectCheckpointRow[]
  recoveryDecisions: ProjectRecoveryDecisionRow[]
  projectEvents: ProjectEventRow[]
  projectOutbox: ProjectEventOutboxRow[]
  savedDrafts: GraphDraftRecord[]
  conversation: ConversationRow | null
  workspace: WorkspaceRow | null
  messages: MessageRow[]
  agentRuns: AgentRunRow[]
}): GraphRunProjection | null {
  if (input.tasks.length === 0 && input.approvals.length === 0 && input.checkpoints.length === 0) return null

  const generatedAt = Date.now()
  const plannerNodeId = nodeId(input.project.id, 'planner')
  const routerNodeId = nodeId(input.project.id, 'tool-router')
  const taskNodes = input.tasks
    .sort((a, b) => a.createdAt - b.createdAt || a.title.localeCompare(b.title))
    .map((task) => taskToNode(input.project.id, task))
  const approvalNodes = input.approvals.map((approval) => approvalToNode(input.project.id, approval))
  const checkpointNodes = input.checkpoints.map((checkpoint) => checkpointToNode(input.project.id, checkpoint))
  const nodes: GraphRunNode[] = [
    {
      id: plannerNodeId,
      label: 'Planner',
      nodeType: 'planner',
      status: taskNodes.length > 0 ? 'complete' : 'pending',
      source: 'synthetic',
      sourceId: null,
      detail: 'Synthetic planner node derived from the project plan and task list.',
      evidence: [],
    },
    {
      id: routerNodeId,
      label: 'Tool Router',
      nodeType: 'tool_router',
      status: deriveRouterStatus(taskNodes),
      source: 'synthetic',
      sourceId: null,
      detail: 'Synthetic tool-router node. This slice does not invoke tools or route execution.',
      evidence: [],
    },
    ...taskNodes,
    ...approvalNodes,
    ...checkpointNodes,
  ]
  const edges = buildEdges({
    projectId: input.project.id,
    tasks: input.tasks,
    dependencies: input.dependencies,
    approvals: input.approvals,
    checkpoints: input.checkpoints,
    plannerNodeId,
    routerNodeId,
  })
  const status = deriveGraphStatus(input.project, nodes)
  const draftReviews = input.approvals
    .map((approval) => approvalToDraftReviewRecord(approval, null))
    .filter((record): record is GraphDraftReviewRecord => record !== null)
    .sort((a, b) => a.requestedAt - b.requestedAt)
  const latestDraftReview = draftReviews.at(-1) ?? null
  const runtimePlanCompile = compileRuntimePlanProjection(input.project.id, input.savedDrafts, draftReviews)
  const replayPreview = previewCheckpointReplayProjection(input.project.id, input.checkpoints, runtimePlanCompile)
  const replayApproval = latestReplayApprovalForPreview(input.approvals, replayPreview.id)
  const replayExecutionCandidate = buildReplayExecutionCandidate(input.project.id, replayApproval)
  const replayDryRun = buildReplayDryRun({
    projectId: input.project.id,
    candidate: replayExecutionCandidate,
    checkpoint: input.checkpoints.find((checkpoint) => checkpoint.id === replayExecutionCandidate.checkpointId) ?? null,
    currentSnapshot: null,
  })
  const replayResumeApproval = latestReplayResumeApprovalForDryRun(input.approvals, replayDryRun.id)
  const replayResumeExecutionGate = buildReplayResumeExecutionGate(input.project.id, replayResumeApproval)
  const checkpointResumeAdapterSpike = buildCheckpointResumeAdapterSpike(input.project.id, replayResumeExecutionGate)
  const checkpointResumeDecisionSchemaGate = buildCheckpointResumeDecisionSchemaGate(input.project.id, checkpointResumeAdapterSpike)
  const checkpointResumeWritePlan = buildCheckpointResumeWritePlan(input.project.id, checkpointResumeDecisionSchemaGate)
  const checkpointResumeExecutionDryRun = buildCheckpointResumeExecutionDryRun(input.project.id, checkpointResumeWritePlan, input.recoveryDecisions)
  const checkpointResumeMutation = checkpointResumeMutationProjection(checkpointResumeExecutionDryRun, input.recoveryDecisions)
  const checkpointResumePostMutationVerify = checkpointResumePostMutationVerifyProjection({
    recoveryDecisions: input.recoveryDecisions,
    approvals: input.approvals,
    projectEvents: input.projectEvents,
    projectOutbox: input.projectOutbox,
    graphProjectionStatus: checkpointResumeMutation.status,
  })
  const checkpointResumeRestoreReadiness = checkpointResumeRestoreReadinessProjection({
    project: input.project,
    tasks: input.tasks,
    checkpoints: input.checkpoints,
    recoveryDecisions: input.recoveryDecisions,
    postMutationVerifyStatus: checkpointResumePostMutationVerify.status,
    postMutationVerifyIssueCount: checkpointResumePostMutationVerify.issueCount,
    currentEventOrdinal: latestEventOrdinal(input.projectEvents),
  })
  const checkpointResumeRestoreExecutionPlan = checkpointResumeRestoreExecutionPlanProjection(checkpointResumeRestoreReadiness)
  const checkpointResumeRestoreMutationDryRun = checkpointResumeRestoreMutationDryRunProjection(checkpointResumeRestoreExecutionPlan)
  const checkpointResumeRestoreMutation = checkpointResumeRestoreMutationProjection(
    checkpointResumeRestoreMutationDryRun,
    input.projectEvents,
  )
  const checkpointResumeRestorePostMutationVerify = checkpointResumeRestorePostMutationVerifyProjection({
    recoveryDecisions: input.recoveryDecisions,
    projectEvents: input.projectEvents,
    projectOutbox: input.projectOutbox,
    graphProjectionStatus: checkpointResumeRestoreMutation.status,
  })
  const checkpointResumeCheckpointRestoreAdapter = checkpointResumeCheckpointRestoreAdapterProjection({
    checkpoints: input.checkpoints,
    postMutationVerifyStatus: checkpointResumeRestorePostMutationVerify.status,
    postMutationVerifyIssueCount: checkpointResumeRestorePostMutationVerify.issueCount,
    checkpointId: checkpointResumeRestoreReadiness.checkpointId,
  })
  const checkpointResumeCheckpointRestorePostAdapterVerify = checkpointResumeCheckpointRestorePostAdapterVerifyProjection({
    recoveryDecisions: input.recoveryDecisions,
    projectEvents: input.projectEvents,
    projectOutbox: input.projectOutbox,
  })
  const checkpointResumeCheckpointRestoreRuntimeReadiness = checkpointResumeCheckpointRestoreRuntimeReadinessProjection({
    projectId: input.project.id,
    recoveryDecisions: input.recoveryDecisions,
    approvals: input.approvals,
    tasks: input.tasks,
    postAdapterVerifyStatus: checkpointResumeCheckpointRestorePostAdapterVerify.status,
    postAdapterVerifyIssueCount: checkpointResumeCheckpointRestorePostAdapterVerify.issueCount,
  })
  const checkpointResumeCheckpointRestoreRuntimeExecutionPlan = checkpointResumeCheckpointRestoreRuntimeExecutionPlanProjection(checkpointResumeCheckpointRestoreRuntimeReadiness)
  const checkpointResumeCheckpointRestoreRuntimeDryRun = checkpointResumeCheckpointRestoreRuntimeDryRunProjection(
    checkpointResumeCheckpointRestoreRuntimeExecutionPlan,
    input.projectEvents,
  )
  const checkpointResumeCheckpointRestoreRuntimeMutation = checkpointResumeCheckpointRestoreRuntimeMutationProjection(
    checkpointResumeCheckpointRestoreRuntimeDryRun,
    checkpointResumeCheckpointRestoreRuntimeExecutionPlan,
    input.projectEvents,
  )
  const checkpointResumeCheckpointRestoreRuntimePostMutationVerify = checkpointResumeCheckpointRestoreRuntimePostMutationVerifyProjection({
    projectEvents: input.projectEvents,
    projectOutbox: input.projectOutbox,
    runtimeExecutionPlanIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeExecutionPlan.idempotencyKey,
    graphProjectionStatus: checkpointResumeCheckpointRestoreRuntimeMutation.status,
  })
  const checkpointResumeCheckpointRestoreRuntimeExecutionGate = checkpointResumeCheckpointRestoreRuntimeExecutionGateProjection({
    postMutationVerify: checkpointResumeCheckpointRestoreRuntimePostMutationVerify,
  })
  const checkpointResumeCheckpointRestoreRuntimeDispatchDryRun = checkpointResumeCheckpointRestoreRuntimeDispatchDryRunProjection({
    executionGate: checkpointResumeCheckpointRestoreRuntimeExecutionGate,
    runtimeIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeExecutionPlan.idempotencyKey,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimeDispatchApproval = checkpointResumeCheckpointRestoreRuntimeDispatchApprovalProjection({
    dryRun: checkpointResumeCheckpointRestoreRuntimeDispatchDryRun,
    approvals: input.approvals,
  })
  const checkpointResumeCheckpointRestoreRuntimeDispatchMutation = checkpointResumeCheckpointRestoreRuntimeDispatchMutationProjection({
    dispatchApproval: checkpointResumeCheckpointRestoreRuntimeDispatchApproval,
    dispatchIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeDispatchDryRun.idempotencyKey,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimePostDispatchVerify = checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyProjection({
    dispatchMutation: checkpointResumeCheckpointRestoreRuntimeDispatchMutation,
    dispatchIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeDispatchDryRun.idempotencyKey,
    projectEvents: input.projectEvents,
    projectOutbox: input.projectOutbox,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGate = checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateProjection({
    postDispatchVerify: checkpointResumeCheckpointRestoreRuntimePostDispatchVerify,
    project: input.project,
    conversation: input.conversation,
    workspace: input.workspace,
    messages: input.messages,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutation = checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationProjection({
    projectId: input.project.id,
    runnerDispatchGate: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGate,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecution = checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionProjection({
    runnerDispatchMutation: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutation,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerify = checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyProjection({
    runnerDispatchExecution: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecution,
    projectOutbox: input.projectOutbox,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyProjection({
    postExecutionVerify: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerify,
    agentRuns: input.agentRuns,
    messages: input.messages,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanProjection({
    projectId: input.project.id,
    lifecycleCompletionVerify: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApproval = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalProjection({
    recoveryPlan: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan,
    approvals: input.approvals,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlan = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanProjection({
    recoveryPlan: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan,
    recoveryApproval: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApproval,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRun = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunProjection({
    recoveryExecutionPlan: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlan,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutation = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationProjection({
    recoveryMutationDryRun: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRun,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerify = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyProjection({
    recoveryMutation: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutation,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlan = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanProjection({
    postMutationVerify: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerify,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRun = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunProjection({
    retryExecutionPlan: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlan,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutation = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationProjection({
    retryMutationDryRun: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRun,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerify = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyProjection({
    retryMutation: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutation,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGate = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateProjection({
    retryPostMutationVerify: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerify,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapter = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterProjection({
    retryExecutionGate: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGate,
    projectEvents: input.projectEvents,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerify = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyProjection({
    retryExecutionAdapter: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapter,
    projectOutbox: input.projectOutbox,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyProjection({
    retryPostExecutionVerify: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerify,
    agentRuns: input.agentRuns,
    messages: input.messages,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanProjection({
    retryLifecycleCompletionVerify: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApproval = checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalProjection({
    retryOutcomePlan: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan,
    approvals: input.approvals,
  })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan =
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanProjection({
      planId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan.id,
      retryOutcomePlan: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan,
      retryOutcomeApproval: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApproval,
    })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun =
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunProjection({
      retryOutcomeRecoveryExecutionPlan: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan,
      projectEvents: input.projectEvents,
    })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutation =
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationProjection({
      retryOutcomeMutationDryRun: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun,
      projectEvents: input.projectEvents,
    })
  const checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerify =
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyProjection({
      retryOutcomeMutation: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutation,
      projectEvents: input.projectEvents,
      projectOutbox: input.projectOutbox,
    })

  return {
    id: `graph_${input.project.id}`,
    graphName: `${input.project.name} graph draft`,
    plannerNode: plannerNodeId,
    executorNodes: taskNodes.map((node) => node.id),
    routerNode: routerNodeId,
    humanGateNodes: approvalNodes.map((node) => node.id),
    status,
    checkpointId: input.checkpoints[0]?.id ?? null,
    projectId: input.project.id,
    projectName: input.project.name,
    rootTaskId: findRootTaskId(input.tasks, input.dependencies),
    nodes,
    edges,
    savedDraftCount: input.savedDrafts.length,
    latestSavedDraftEventId: input.savedDrafts.at(-1)?.sourceEventId ?? null,
    latestSavedAt: input.savedDrafts.at(-1)?.savedAt ?? null,
    draftReviewCount: draftReviews.length,
    latestDraftReviewApprovalId: latestDraftReview?.approvalId ?? null,
    latestDraftReviewStatus: latestDraftReview?.approvalStatus ?? null,
    runtimePlanCompileStatus: runtimePlanCompile.status,
    runtimePlanCompileIssueCount: runtimePlanCompile.checks.filter((check) => check.status === 'fail').length,
    runtimePlanCompileApprovalId: runtimePlanCompile.approvalId,
    checkpointReplayPreviewStatus: replayPreview.status,
    checkpointReplayPreviewIssueCount: replayPreview.issueCount,
    checkpointReplayPreviewCheckpointId: replayPreview.checkpointId,
    checkpointReplayApprovalStatus: replayApprovalStatus(replayPreview, replayApproval),
    checkpointReplayApprovalId: replayApproval?.approvalId ?? null,
    checkpointReplayExecutionCandidateStatus: replayExecutionCandidate.status,
    checkpointReplayExecutionCandidateApprovalId: replayExecutionCandidate.approvalId,
    checkpointReplayDryRunStatus: replayDryRun.status,
    checkpointReplayDryRunIssueCount: replayDryRun.issueCount,
    checkpointReplayDryRunApprovalId: replayDryRun.approvalId,
    checkpointReplayResumeApprovalStatus: replayResumeApprovalStatus(replayDryRun, replayResumeApproval),
    checkpointReplayResumeApprovalId: replayResumeApproval?.approvalId ?? null,
    checkpointReplayResumeExecutionGateStatus: replayResumeExecutionGate.status,
    checkpointReplayResumeExecutionApprovalId: replayResumeExecutionGate.resumeApprovalId,
    checkpointResumeAdapterSpikeStatus: checkpointResumeAdapterSpike.status,
    checkpointResumeAdapterSpikeIssueCount: checkpointResumeAdapterSpike.issueCount,
    checkpointResumeDecisionSchemaGateStatus: checkpointResumeDecisionSchemaGate.status,
    checkpointResumeDecisionSchemaGateIssueCount: checkpointResumeDecisionSchemaGate.issueCount,
    checkpointResumeWritePlanStatus: checkpointResumeWritePlan.status,
    checkpointResumeWritePlanIssueCount: checkpointResumeWritePlan.issueCount,
    checkpointResumeExecutionDryRunStatus: checkpointResumeExecutionDryRun.status,
    checkpointResumeExecutionDryRunIssueCount: checkpointResumeExecutionDryRun.issueCount,
    checkpointResumeMutationStatus: checkpointResumeMutation.status,
    checkpointResumeMutationIssueCount: checkpointResumeMutation.issueCount,
    checkpointResumeMutationDecisionId: checkpointResumeMutation.decisionId,
    checkpointResumePostMutationVerifyStatus: checkpointResumePostMutationVerify.status,
    checkpointResumePostMutationVerifyIssueCount: checkpointResumePostMutationVerify.issueCount,
    checkpointResumePostMutationVerifyAuditEventId: checkpointResumePostMutationVerify.auditEventId,
    checkpointResumeRestoreReadinessStatus: checkpointResumeRestoreReadiness.status,
    checkpointResumeRestoreReadinessIssueCount: checkpointResumeRestoreReadiness.issueCount,
    checkpointResumeRestoreReadinessCheckpointId: checkpointResumeRestoreReadiness.checkpointId,
    checkpointResumeRestoreExecutionPlanStatus: checkpointResumeRestoreExecutionPlan.status,
    checkpointResumeRestoreExecutionPlanIssueCount: checkpointResumeRestoreExecutionPlan.issueCount,
    checkpointResumeRestoreExecutionPlanIdempotencyKey: checkpointResumeRestoreExecutionPlan.idempotencyKey,
    checkpointResumeRestoreMutationDryRunStatus: checkpointResumeRestoreMutationDryRun.status,
    checkpointResumeRestoreMutationDryRunIssueCount: checkpointResumeRestoreMutationDryRun.issueCount,
    checkpointResumeRestoreMutationDryRunIdempotencyKey: checkpointResumeRestoreMutationDryRun.idempotencyKey,
    checkpointResumeRestoreMutationStatus: checkpointResumeRestoreMutation.status,
    checkpointResumeRestoreMutationIssueCount: checkpointResumeRestoreMutation.issueCount,
    checkpointResumeRestoreMutationAuditEventId: checkpointResumeRestoreMutation.auditEventId,
    checkpointResumeRestorePostMutationVerifyStatus: checkpointResumeRestorePostMutationVerify.status,
    checkpointResumeRestorePostMutationVerifyIssueCount: checkpointResumeRestorePostMutationVerify.issueCount,
    checkpointResumeRestorePostMutationVerifyAuditEventId: checkpointResumeRestorePostMutationVerify.auditEventId,
    checkpointResumeCheckpointRestoreAdapterStatus: checkpointResumeCheckpointRestoreAdapter.status,
    checkpointResumeCheckpointRestoreAdapterIssueCount: checkpointResumeCheckpointRestoreAdapter.issueCount,
    checkpointResumeCheckpointRestoreAdapterCheckpointId: checkpointResumeCheckpointRestoreAdapter.checkpointId,
    checkpointResumeCheckpointRestorePostAdapterVerifyStatus: checkpointResumeCheckpointRestorePostAdapterVerify.status,
    checkpointResumeCheckpointRestorePostAdapterVerifyIssueCount: checkpointResumeCheckpointRestorePostAdapterVerify.issueCount,
    checkpointResumeCheckpointRestorePostAdapterVerifyAuditEventId: checkpointResumeCheckpointRestorePostAdapterVerify.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeReadinessStatus: checkpointResumeCheckpointRestoreRuntimeReadiness.status,
    checkpointResumeCheckpointRestoreRuntimeReadinessIssueCount: checkpointResumeCheckpointRestoreRuntimeReadiness.issueCount,
    checkpointResumeCheckpointRestoreRuntimeReadinessCheckpointId: checkpointResumeCheckpointRestoreRuntimeReadiness.checkpointId,
    checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus: checkpointResumeCheckpointRestoreRuntimeExecutionPlan.status,
    checkpointResumeCheckpointRestoreRuntimeExecutionPlanIssueCount: checkpointResumeCheckpointRestoreRuntimeExecutionPlan.issueCount,
    checkpointResumeCheckpointRestoreRuntimeExecutionPlanIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeExecutionPlan.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeDryRunStatus: checkpointResumeCheckpointRestoreRuntimeDryRun.status,
    checkpointResumeCheckpointRestoreRuntimeDryRunIssueCount: checkpointResumeCheckpointRestoreRuntimeDryRun.issueCount,
    checkpointResumeCheckpointRestoreRuntimeDryRunIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeDryRun.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeMutationStatus: checkpointResumeCheckpointRestoreRuntimeMutation.status,
    checkpointResumeCheckpointRestoreRuntimeMutationIssueCount: checkpointResumeCheckpointRestoreRuntimeMutation.issueCount,
    checkpointResumeCheckpointRestoreRuntimeMutationAuditEventId: checkpointResumeCheckpointRestoreRuntimeMutation.auditEventId,
    checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus: checkpointResumeCheckpointRestoreRuntimePostMutationVerify.status,
    checkpointResumeCheckpointRestoreRuntimePostMutationVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimePostMutationVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimePostMutationVerifyAuditEventId: checkpointResumeCheckpointRestoreRuntimePostMutationVerify.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus: checkpointResumeCheckpointRestoreRuntimeExecutionGate.status,
    checkpointResumeCheckpointRestoreRuntimeExecutionGateIssueCount: checkpointResumeCheckpointRestoreRuntimeExecutionGate.issueCount,
    checkpointResumeCheckpointRestoreRuntimeExecutionGateAuditEventId: checkpointResumeCheckpointRestoreRuntimeExecutionGate.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus: checkpointResumeCheckpointRestoreRuntimeDispatchDryRun.status,
    checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIssueCount: checkpointResumeCheckpointRestoreRuntimeDispatchDryRun.issueCount,
    checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeDispatchDryRun.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus: checkpointResumeCheckpointRestoreRuntimeDispatchApproval.status,
    checkpointResumeCheckpointRestoreRuntimeDispatchApprovalId: checkpointResumeCheckpointRestoreRuntimeDispatchApproval.approvalId,
    checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus: checkpointResumeCheckpointRestoreRuntimeDispatchMutation.status,
    checkpointResumeCheckpointRestoreRuntimeDispatchMutationIssueCount: checkpointResumeCheckpointRestoreRuntimeDispatchMutation.issueCount,
    checkpointResumeCheckpointRestoreRuntimeDispatchMutationAuditEventId: checkpointResumeCheckpointRestoreRuntimeDispatchMutation.auditEventId,
    checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus: checkpointResumeCheckpointRestoreRuntimePostDispatchVerify.status,
    checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimePostDispatchVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyAuditEventId: checkpointResumeCheckpointRestoreRuntimePostDispatchVerify.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGate.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGate.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateAgentId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGate.agentId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateConversationId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGate.conversationId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateTriggerMessageId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGate.triggerMessageId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutation.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutation.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutation.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecution.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecution.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecution.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionRunId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecution.runId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerify.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerify.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyRunId: checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerify.runId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify.runId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify.runStatus,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyOutputMessageCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify.outputMessageCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyOutputArtifactCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify.outputArtifactCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRecoveryRequired: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerify.recoveryRequired,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanKind: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan.planKind,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanRecommendedAction: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan.recommendedAction,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanRecoveryRequired: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlan.recoveryRequired,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApproval.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApproval.approvalId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlan.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlan.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlan.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRun.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRun.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRun.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutation.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutation.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutation.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerify.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerify.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlan.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlan.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlan.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRun.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRun.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRun.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutation.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutation.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutation.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerify.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerify.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGate.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGate.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGate.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapter.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapter.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapter.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterRunId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapter.runId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerify.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerify.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyRunId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerify.runId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify.runId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify.runStatus,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyOutputMessageCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify.outputMessageCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyOutputArtifactCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify.outputArtifactCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRecoveryRequired: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerify.recoveryRequired,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanKind: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan.planKind,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecommendedAction: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan.recommendedAction,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecoveryRequired: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlan.recoveryRequired,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApproval.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApproval.approvalId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun.idempotencyKey,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutation.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutation.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutation.auditEventId,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyStatus: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerify.status,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyIssueCount: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerify.issueCount,
    checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyAuditEventId: checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerify.auditEventId,
    nextAction: nextActionForStatus(status),
    blockedReason: blockedReasonForNodes(nodes),
    generatedAt,
  }
}

async function getGraphForProject(projectId: string): Promise<GraphRunProjection | null> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new GraphRuntimeGateServiceError(`Project not found: ${projectId}`, 'GRAPH_RUNTIME_PROJECT_NOT_FOUND')
  }

  const [tasks, approvals, checkpoints, recoveryDecisions, projectEvents, projectOutbox, conversation, workspace, messages, agentRuns] = await Promise.all([
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
      orderBy: [desc(schema.projectTasks.updatedAt)],
    }),
    db.query.projectApprovals.findMany({
      where: eq(schema.projectApprovals.projectId, projectId),
      orderBy: [desc(schema.projectApprovals.createdAt)],
    }),
    db.query.projectCheckpoints.findMany({
      where: eq(schema.projectCheckpoints.projectId, projectId),
      orderBy: [desc(schema.projectCheckpoints.createdAt)],
    }),
    db.query.projectRecoveryDecisions.findMany({
      where: eq(schema.projectRecoveryDecisions.projectId, projectId),
      orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
    }),
    db.query.projectEvents.findMany({
      where: eq(schema.projectEvents.projectId, projectId),
      orderBy: [desc(schema.projectEvents.createdAt)],
    }),
    db.query.projectEventOutbox.findMany({
      where: eq(schema.projectEventOutbox.projectId, projectId),
      orderBy: [desc(schema.projectEventOutbox.createdAt)],
    }),
    project.primaryConversationId
      ? db.query.conversations.findFirst({ where: eq(schema.conversations.id, project.primaryConversationId) }).then((row) => row ?? null)
      : Promise.resolve(null),
    project.primaryConversationId
      ? db.query.workspaces.findFirst({ where: eq(schema.workspaces.conversationId, project.primaryConversationId) }).then((row) => row ?? null)
      : Promise.resolve(null),
    project.primaryConversationId
      ? db.query.messages.findMany({
          where: eq(schema.messages.conversationId, project.primaryConversationId),
          orderBy: [desc(schema.messages.createdAt)],
        })
      : Promise.resolve([]),
    project.primaryConversationId
      ? db.query.agentRuns.findMany({
          where: eq(schema.agentRuns.conversationId, project.primaryConversationId),
          orderBy: [desc(schema.agentRuns.startedAt)],
        })
      : Promise.resolve([]),
  ])
  const savedDrafts = groupSavedDraftEvents(projectEvents).get(projectId) ?? []
  const taskIds = tasks.map((task) => task.id)
  const dependencies = taskIds.length > 0
    ? await db.query.projectTaskDependencies.findMany({
        where: inArray(schema.projectTaskDependencies.taskId, taskIds),
      })
    : []

  return projectToGraph({ project, tasks, dependencies, approvals, checkpoints, recoveryDecisions, projectEvents, projectOutbox, savedDrafts, conversation, workspace, messages, agentRuns })
}

function taskToNode(projectId: string, task: ProjectTaskRow): GraphRunNode {
  return {
    id: taskNodeId(projectId, task.id),
    label: task.title,
    nodeType: 'executor',
    status: taskStatusToNodeStatus(task.status),
    source: 'task',
    sourceId: task.id,
    detail: `${task.role} / ${task.kind} / ${task.status}`,
    evidence: [{ kind: 'event', id: task.id, label: 'Project task' }],
  }
}

function approvalToNode(projectId: string, approval: ProjectApprovalRow): GraphRunNode {
  return {
    id: approvalNodeId(projectId, approval.id),
    label: `Approval ${approval.status}`,
    nodeType: 'human_gate',
    status: approvalStatusToNodeStatus(approval.status),
    source: 'approval',
    sourceId: approval.id,
    detail: `${approval.riskLevel} risk approval${approval.taskId ? ` for ${approval.taskId}` : ''}.`,
    evidence: [{ kind: 'approval', id: approval.id, label: approval.status }],
  }
}

function checkpointToNode(projectId: string, checkpoint: ProjectCheckpointRow): GraphRunNode {
  return {
    id: checkpointNodeId(projectId, checkpoint.id),
    label: checkpoint.label,
    nodeType: 'checkpoint',
    status: 'complete',
    source: 'checkpoint',
    sourceId: checkpoint.id,
    detail: checkpoint.summary ?? 'Project checkpoint is available for operator review.',
    evidence: [{ kind: 'checkpoint', id: checkpoint.id, label: checkpoint.label }],
  }
}

function buildEdges(input: {
  projectId: string
  tasks: ProjectTaskRow[]
  dependencies: ProjectTaskDependencyRow[]
  approvals: ProjectApprovalRow[]
  checkpoints: ProjectCheckpointRow[]
  plannerNodeId: string
  routerNodeId: string
}): GraphRunEdge[] {
  const taskIds = new Set(input.tasks.map((task) => task.id))
  const dependentTaskIds = new Set(input.dependencies.map((dependency) => dependency.taskId))
  const rootTasks = input.tasks.filter((task) => !dependentTaskIds.has(task.id))
  const edges: GraphRunEdge[] = []

  for (const task of rootTasks) {
    edges.push({
      id: edgeId(input.projectId, 'planner', task.id),
      fromNodeId: input.plannerNodeId,
      toNodeId: taskNodeId(input.projectId, task.id),
      edgeType: 'plan_to_task',
      guard: 'Planner has a task draft.',
    })
  }

  for (const dependency of input.dependencies) {
    if (!taskIds.has(dependency.taskId) || !taskIds.has(dependency.dependsOnTaskId)) continue
    edges.push({
      id: edgeId(input.projectId, dependency.dependsOnTaskId, dependency.taskId),
      fromNodeId: taskNodeId(input.projectId, dependency.dependsOnTaskId),
      toNodeId: taskNodeId(input.projectId, dependency.taskId),
      edgeType: 'dependency',
      guard: 'Upstream task must complete before downstream execution.',
    })
  }

  for (const task of input.tasks) {
    edges.push({
      id: edgeId(input.projectId, 'router', task.id),
      fromNodeId: input.routerNodeId,
      toNodeId: taskNodeId(input.projectId, task.id),
      edgeType: 'router_to_task',
      guard: 'Tool routing remains read-only in this gate.',
    })
  }

  for (const approval of input.approvals) {
    if (!approval.taskId || !taskIds.has(approval.taskId)) continue
    edges.push({
      id: edgeId(input.projectId, approval.taskId, approval.id),
      fromNodeId: taskNodeId(input.projectId, approval.taskId),
      toNodeId: approvalNodeId(input.projectId, approval.id),
      edgeType: 'task_to_human_gate',
      guard: 'Human approval must be resolved before risky action execution.',
    })
  }

  for (const checkpoint of input.checkpoints) {
    const sourceTask = input.tasks[0]
    if (!sourceTask) continue
    edges.push({
      id: edgeId(input.projectId, sourceTask.id, checkpoint.id),
      fromNodeId: taskNodeId(input.projectId, sourceTask.id),
      toNodeId: checkpointNodeId(input.projectId, checkpoint.id),
      edgeType: 'task_to_checkpoint',
      guard: 'Checkpoint records recoverable graph state for review only.',
    })
  }

  return edges
}

function deriveGraphStatus(project: ProjectRow, nodes: GraphRunNode[]): GraphRunProjection['status'] {
  if (project.status === 'FAILED' || project.status === 'TERMINATED') return 'failed'
  if (nodes.some((node) => node.status === 'failed')) return 'failed'
  if (nodes.some((node) => node.status === 'waiting_human')) return 'waiting_human'
  if (nodes.some((node) => node.status === 'running')) return 'running'
  if (nodes.some((node) => node.status === 'blocked')) return 'waiting_human'
  if (nodes.some((node) => node.status === 'pending')) return 'ready'
  return 'complete'
}

function deriveRouterStatus(taskNodes: GraphRunNode[]): GraphRunNode['status'] {
  if (taskNodes.some((node) => node.status === 'failed')) return 'failed'
  if (taskNodes.some((node) => node.status === 'running')) return 'running'
  if (taskNodes.some((node) => node.status === 'blocked')) return 'blocked'
  return taskNodes.length > 0 ? 'complete' : 'pending'
}

function taskStatusToNodeStatus(status: ProjectTaskRow['status']): GraphRunNode['status'] {
  switch (status) {
    case 'RUNNING':
      return 'running'
    case 'WAITING_DEPENDENCY':
    case 'BLOCKED':
      return 'blocked'
    case 'REVIEW_REQUIRED':
      return 'waiting_human'
    case 'COMPLETED':
      return 'complete'
    case 'FAILED':
    case 'CANCELLED':
      return 'failed'
    default:
      return 'pending'
  }
}

function approvalStatusToNodeStatus(status: ProjectApprovalRow['status']): GraphRunNode['status'] {
  switch (status) {
    case 'REQUESTED':
      return 'waiting_human'
    case 'APPROVED':
    case 'EXECUTED':
      return 'complete'
    case 'REJECTED':
    case 'EXPIRED':
    case 'CANCELLED':
      return 'blocked'
  }
}

function findRootTaskId(tasks: ProjectTaskRow[], dependencies: ProjectTaskDependencyRow[]): string | null {
  const dependentTaskIds = new Set(dependencies.map((dependency) => dependency.taskId))
  return tasks.find((task) => !dependentTaskIds.has(task.id))?.id ?? tasks[0]?.id ?? null
}

function nextActionForStatus(status: GraphRunProjection['status']): string {
  switch (status) {
    case 'draft':
    case 'ready':
      return 'Review graph draft and confirm node/edge semantics before enabling runtime execution.'
    case 'running':
      return 'Inspect active task nodes and keep execution in existing AgentRunner paths.'
    case 'waiting_human':
      return 'Resolve human gates before considering graph execution resume.'
    case 'failed':
      return 'Use Autopilot and recovery gates before retrying graph execution.'
    case 'complete':
      return 'Archive graph evidence and consider checkpoint replay design next.'
  }
}

function blockedReasonForNodes(nodes: GraphRunNode[]): string | null {
  const blocked = nodes.find((node) => node.status === 'blocked' || node.status === 'failed')
  return blocked ? `${blocked.label}: ${blocked.detail}` : null
}

function emptySnapshot(): GraphRuntimeGateSnapshot {
  return {
    generatedAt: Date.now(),
    summary: {
      graphs: 0,
      nodes: 0,
      waitingHuman: 0,
      blocked: 0,
      checkpoints: 0,
      savedDrafts: 0,
      draftReviews: 0,
      runtimePlanCompileReady: 0,
      runtimePlanCompileBlocked: 0,
      checkpointReplayPreviewReady: 0,
      checkpointReplayPreviewBlocked: 0,
      checkpointReplayApprovalRequested: 0,
      checkpointReplayApprovalApproved: 0,
      checkpointReplayApprovalBlocked: 0,
      checkpointReplayExecutionCandidateReady: 0,
      checkpointReplayExecutionCandidateBlocked: 0,
      checkpointReplayDryRunReady: 0,
      checkpointReplayDryRunBlocked: 0,
      checkpointReplayResumeApprovalRequested: 0,
      checkpointReplayResumeApprovalApproved: 0,
      checkpointReplayResumeApprovalBlocked: 0,
      checkpointReplayResumeExecutionGateReady: 0,
      checkpointReplayResumeExecutionGateBlocked: 0,
      checkpointResumeAdapterSpikeReady: 0,
      checkpointResumeAdapterSpikeBlocked: 0,
      checkpointResumeDecisionSchemaGateReady: 0,
      checkpointResumeDecisionSchemaGateBlocked: 0,
      checkpointResumeWritePlanReady: 0,
      checkpointResumeWritePlanBlocked: 0,
      checkpointResumeExecutionDryRunReady: 0,
      checkpointResumeExecutionDryRunBlocked: 0,
      checkpointResumeMutationReady: 0,
      checkpointResumeMutationBlocked: 0,
      checkpointResumeMutationExecuted: 0,
      checkpointResumePostMutationVerifyReady: 0,
      checkpointResumePostMutationVerifyBlocked: 0,
      checkpointResumeRestoreReadinessReady: 0,
      checkpointResumeRestoreReadinessBlocked: 0,
      checkpointResumeRestoreExecutionPlanReady: 0,
      checkpointResumeRestoreExecutionPlanBlocked: 0,
      checkpointResumeRestoreMutationDryRunReady: 0,
      checkpointResumeRestoreMutationDryRunBlocked: 0,
      checkpointResumeRestoreMutationReady: 0,
      checkpointResumeRestoreMutationBlocked: 0,
      checkpointResumeRestoreMutationExecuted: 0,
      checkpointResumeRestorePostMutationVerifyReady: 0,
      checkpointResumeRestorePostMutationVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreAdapterReady: 0,
      checkpointResumeCheckpointRestoreAdapterBlocked: 0,
      checkpointResumeCheckpointRestorePostAdapterVerifyReady: 0,
      checkpointResumeCheckpointRestorePostAdapterVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeReadinessReady: 0,
      checkpointResumeCheckpointRestoreRuntimeReadinessBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanReady: 0,
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeDryRunReady: 0,
      checkpointResumeCheckpointRestoreRuntimeDryRunBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeMutationExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeExecutionGateReady: 0,
      checkpointResumeCheckpointRestoreRuntimeExecutionGateBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunReady: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalRequested: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalApproved: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRequested: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalApproved: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRequested: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalApproved: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationExecuted: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyBlocked: 0,
    },
    graphs: [],
  }
}

function previewCheckpointReplayProjection(
  projectId: string,
  checkpoints: ProjectCheckpointRow[],
  compile: RuntimePlanCompileResult,
): CheckpointReplayPreviewResult {
  return buildCheckpointReplayPreview({
    projectId,
    checkpoint: checkpoints[0] ?? null,
    currentSnapshot: null,
    compile,
  })
}

function buildCheckpointReplayPreview(input: {
  projectId: string
  checkpoint: ProjectCheckpointRow | null
  currentSnapshot: ProjectRecoverySnapshot | null
  compile: RuntimePlanCompileResult
}): CheckpointReplayPreviewResult {
  const issues: CheckpointReplayPreviewResult['issues'] = []
  const checkpointEventOrdinal = readSnapshotNumber(input.checkpoint?.snapshot, 'latestEventOrdinal')
  const currentEventOrdinal = input.currentSnapshot?.latestEventOrdinal ?? null

  if (!input.checkpoint) {
    issues.push({
      id: 'checkpoint-required',
      severity: 'blocker',
      detail: 'Checkpoint replay preview requires at least one project checkpoint.',
    })
  }
  if (input.compile.status !== 'ready') {
    issues.push({
      id: 'compile-ready-required',
      severity: 'blocker',
      detail: 'Replay preview requires a ready runtime plan compile result.',
    })
  }
  if (checkpointEventOrdinal !== null && currentEventOrdinal !== null && currentEventOrdinal < checkpointEventOrdinal) {
    issues.push({
      id: 'event-cursor-regression',
      severity: 'blocker',
      detail: `Current event cursor ${currentEventOrdinal} is behind checkpoint cursor ${checkpointEventOrdinal}.`,
    })
  }

  const status = issues.some((issue) => issue.severity === 'blocker') ? 'blocked' : 'ready'
  const steps: CheckpointReplayPreviewResult['steps'] = [
    {
      id: 'load-checkpoint',
      label: 'Load checkpoint snapshot',
      status: input.checkpoint ? 'ready' : 'blocked',
      detail: input.checkpoint ? `Checkpoint ${input.checkpoint.id} is available for preview.` : 'No checkpoint is available.',
    },
    {
      id: 'verify-event-cursor',
      label: 'Verify event cursor',
      status: checkpointEventOrdinal === null || currentEventOrdinal === null || currentEventOrdinal >= checkpointEventOrdinal ? 'ready' : 'blocked',
      detail: `checkpoint=${checkpointEventOrdinal ?? 'unknown'} current=${currentEventOrdinal ?? 'unknown'}.`,
    },
    {
      id: 'verify-runtime-plan',
      label: 'Verify runtime plan compile result',
      status: input.compile.status === 'ready' ? 'ready' : 'blocked',
      detail: `Compile status is ${input.compile.status}; ${input.compile.checks.filter((check) => check.status === 'fail').length} compile issues.`,
    },
    {
      id: 'no-state-mutation',
      label: 'Confirm preview-only execution policy',
      status: 'ready',
      detail: 'Preview does not restore checkpoint state, update tasks, release leases, retry nodes, or dispatch runners.',
    },
  ]

  return CheckpointReplayPreviewResultSchema.parse({
    id: `cpr_${input.checkpoint?.id ?? input.projectId}`,
    projectId: input.projectId,
    checkpointId: input.checkpoint?.id ?? null,
    checkpointLabel: input.checkpoint?.label ?? null,
    checkpointEventOrdinal,
    currentEventOrdinal,
    status,
    compileStatus: input.compile.status,
    compileApprovalId: input.compile.approvalId,
    issueCount: issues.length,
    issues,
    steps,
    generatedAt: Date.now(),
  })
}

function readSnapshotNumber(snapshot: Record<string, unknown> | undefined, key: string): number | null {
  const value = snapshot?.[key]
  return typeof value === 'number' && Number.isInteger(value) ? value : null
}

function readSnapshotString(snapshot: Record<string, unknown> | undefined, key: string): string | null {
  const value = snapshot?.[key]
  return typeof value === 'string' && value ? value : null
}

function readSnapshotStringArray(snapshot: Record<string, unknown> | undefined, key: string): string[] {
  const value = snapshot?.[key]
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && Boolean(item)) : []
}

function readSnapshotRecord(snapshot: Record<string, unknown> | undefined, key: string): Record<string, number> {
  const value = snapshot?.[key]
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, number] => (
      typeof entry[0] === 'string' && typeof entry[1] === 'number' && Number.isInteger(entry[1]) && entry[1] >= 0
    )),
  )
}

function compileRuntimePlanProjection(
  projectId: string,
  savedDrafts: GraphDraftRecord[],
  reviews: GraphDraftReviewRecord[],
): RuntimePlanCompileResult {
  const selectedReview = [...reviews].reverse().find((review) => review.approvalStatus === 'APPROVED') ?? null
  if (!selectedReview) {
    return RuntimePlanCompileResultSchema.parse({
      id: `gpc_${projectId}`,
      projectId,
      graphId: `graph_${projectId}`,
      graphVersion: null,
      graphDraftEventId: null,
      approvalId: null,
      status: 'blocked',
      nodeCount: 0,
      edgeCount: 0,
      checks: [{
        id: 'approved-review-required',
        label: 'Approved graph draft review exists',
        status: 'fail',
        detail: 'Runtime plan compile requires an APPROVED graph_draft_review approval.',
      }],
      plan: null,
    })
  }

  const selectedDraft = savedDrafts.find((draft) => draft.sourceEventId === selectedReview.graphDraftEventId) ?? null
  if (!selectedDraft) {
    return RuntimePlanCompileResultSchema.parse({
      id: `gpc_${projectId}`,
      projectId,
      graphId: selectedReview.graphId,
      graphVersion: selectedReview.graphVersion,
      graphDraftEventId: selectedReview.graphDraftEventId,
      approvalId: selectedReview.approvalId,
      status: 'blocked',
      nodeCount: 0,
      edgeCount: 0,
      checks: [{
        id: 'saved-draft-required',
        label: 'Reviewed saved draft exists',
        status: 'fail',
        detail: `Saved graph draft event ${selectedReview.graphDraftEventId} was not found.`,
      }],
      plan: null,
    })
  }

  const checks = buildRuntimePlanChecks(selectedDraft.graph)
  const status = checks.every((check) => check.status === 'pass') ? 'ready' : 'blocked'
  return RuntimePlanCompileResultSchema.parse({
    id: `gpc_${selectedReview.approvalId}`,
    projectId,
    graphId: selectedDraft.graphId,
    graphVersion: selectedDraft.graphVersion,
    graphDraftEventId: selectedDraft.sourceEventId,
    approvalId: selectedReview.approvalId,
    status,
    nodeCount: selectedDraft.graph.nodes.length,
    edgeCount: selectedDraft.graph.edges.length,
    checks,
    plan: {
      entryNodeId: selectedDraft.graph.plannerNode,
      nodeIds: selectedDraft.graph.nodes.map((node) => node.id),
      edgeIds: selectedDraft.graph.edges.map((edge) => edge.id),
      humanGateNodeIds: selectedDraft.graph.nodes.filter((node) => node.nodeType === 'human_gate').map((node) => node.id),
      checkpointNodeIds: selectedDraft.graph.nodes.filter((node) => node.nodeType === 'checkpoint').map((node) => node.id),
      executionPolicy: 'compile_only_no_execution',
    },
  })
}

function buildRuntimePlanChecks(graph: GraphRunProjection): RuntimePlanCompileResult['checks'] {
  const nodeIds = graph.nodes.map((node) => node.id)
  const uniqueNodeIds = new Set(nodeIds)
  const missingEdgeRefs = graph.edges.filter((edge) => !uniqueNodeIds.has(edge.fromNodeId) || !uniqueNodeIds.has(edge.toNodeId))
  const emptyGuards = graph.edges.filter((edge) => !edge.guard.trim())
  return [
    {
      id: 'unique-node-ids',
      label: 'Node ids are unique',
      status: uniqueNodeIds.size === nodeIds.length ? 'pass' : 'fail',
      detail: uniqueNodeIds.size === nodeIds.length ? `${nodeIds.length} unique nodes.` : 'Duplicate graph node ids were found.',
    },
    {
      id: 'edge-endpoints-exist',
      label: 'Edge endpoints reference existing nodes',
      status: missingEdgeRefs.length === 0 ? 'pass' : 'fail',
      detail: missingEdgeRefs.length === 0 ? `${graph.edges.length} edges have valid endpoints.` : `${missingEdgeRefs.length} edges reference missing nodes.`,
    },
    {
      id: 'entry-node-exists',
      label: 'Planner entry node exists',
      status: uniqueNodeIds.has(graph.plannerNode) ? 'pass' : 'fail',
      detail: uniqueNodeIds.has(graph.plannerNode) ? `Entry node ${graph.plannerNode} is present.` : `Entry node ${graph.plannerNode} is missing.`,
    },
    {
      id: 'executor-node-present',
      label: 'At least one executor node exists',
      status: graph.executorNodes.some((nodeId) => uniqueNodeIds.has(nodeId)) ? 'pass' : 'fail',
      detail: graph.executorNodes.some((nodeId) => uniqueNodeIds.has(nodeId))
        ? `${graph.executorNodes.length} executor nodes are declared.`
        : 'No executor node is available for future runtime planning.',
    },
    {
      id: 'edge-guards-present',
      label: 'Every edge has a guard',
      status: emptyGuards.length === 0 ? 'pass' : 'fail',
      detail: emptyGuards.length === 0 ? `${graph.edges.length} edge guards are present.` : `${emptyGuards.length} edges are missing guards.`,
    },
  ]
}

function groupSavedDraftEvents(events: ProjectEventRow[]): Map<string, GraphDraftRecord[]> {
  const grouped = new Map<string, GraphDraftRecord[]>()
  for (const event of events) {
    if (event.type !== GRAPH_DRAFT_SAVED_EVENT) continue
    const record = eventToDraftRecord(event)
    if (!record) continue
    grouped.set(event.projectId, [...(grouped.get(event.projectId) ?? []), record])
  }
  for (const [projectId, records] of grouped) {
    grouped.set(projectId, records.sort((a, b) => a.savedAt - b.savedAt || a.graphVersion - b.graphVersion))
  }
  return grouped
}

function eventToDraftRecord(event: ProjectEventRow): GraphDraftRecord | null {
  if (event.type !== GRAPH_DRAFT_SAVED_EVENT) return null
  const parsed = GraphDraftRecordSchema.safeParse({
    id: `gdr_${event.id}`,
    projectId: event.projectId,
    graphId: event.payload.graphId,
    graphVersion: event.payload.graphVersion,
    savedBy: event.payload.savedBy ?? event.actorId ?? 'unknown',
    reason: event.payload.reason ?? null,
    sourceEventId: event.id,
    savedAt: event.createdAt,
    graph: event.payload.graphDraft,
  })
  return parsed.success ? parsed.data : null
}

function approvalToDraftReviewRecord(
  approval: ProjectApprovalRow,
  sourceEventId: string | null,
): GraphDraftReviewRecord | null {
  if (approval.request.kind !== GRAPH_DRAFT_REVIEW_KIND) return null
  const parsed = GraphDraftReviewRecordSchema.safeParse({
    id: `gdrv_${approval.id}`,
    projectId: approval.projectId,
    graphId: approval.request.graphId,
    graphVersion: approval.request.graphVersion,
    graphDraftEventId: approval.request.graphDraftEventId,
    approvalId: approval.id,
    approvalStatus: approval.status,
    requestedBy: approval.request.requestedBy ?? approval.resolvedBy ?? 'unknown',
    reason: approval.request.reason ?? null,
    sourceEventId,
    requestedAt: approval.createdAt,
  })
  return parsed.success ? parsed.data : null
}

function latestReplayApprovalForPreview(
  approvals: ProjectApprovalRow[],
  checkpointReplayPreviewId: string,
): CheckpointReplayApprovalRecord | null {
  const records = approvals
    .map(approvalToReplayApprovalRecord)
    .filter((record): record is CheckpointReplayApprovalRecord => record !== null)
    .filter((record) => record.checkpointReplayPreviewId === checkpointReplayPreviewId)
    .sort((a, b) => a.requestedAt - b.requestedAt)
  return records.at(-1) ?? null
}

function replayApprovalStatus(
  replayPreview: CheckpointReplayPreviewResult,
  replayApproval: CheckpointReplayApprovalRecord | null,
): GraphRunProjection['checkpointReplayApprovalStatus'] {
  if (replayApproval?.approvalStatus === 'APPROVED') return 'approved'
  if (replayApproval?.approvalStatus === 'REQUESTED') return 'requested'
  return replayPreview.status === 'ready' ? 'none' : 'blocked'
}

function approvalToReplayApprovalRecord(approval: ProjectApprovalRow): CheckpointReplayApprovalRecord | null {
  if (approval.request.kind !== CHECKPOINT_REPLAY_APPROVAL_KIND) return null
  const parsed = CheckpointReplayApprovalRecordSchema.safeParse({
    id: `cpra_${approval.id}`,
    projectId: approval.projectId,
    approvalId: approval.id,
    approvalStatus: approval.status,
    approvalVersion: approval.version,
    checkpointReplayPreviewId: approval.request.checkpointReplayPreviewId,
    checkpointId: approval.request.checkpointId,
    compileApprovalId: approval.request.compileApprovalId,
    requestedBy: approval.request.requestedBy ?? approval.resolvedBy ?? 'unknown',
    reason: approval.request.reason ?? null,
    requestedAt: approval.createdAt,
  })
  return parsed.success ? parsed.data : null
}

function buildReplayExecutionCandidate(
  projectId: string,
  replayApproval: CheckpointReplayApprovalRecord | null,
): CheckpointReplayExecutionCandidate {
  const status = replayApproval
    ? replayApproval.approvalStatus === 'APPROVED' ? 'ready' : 'blocked'
    : 'none'
  const blockedReason = replayApproval
    ? replayApproval.approvalStatus === 'APPROVED'
      ? null
      : `Replay approval is ${replayApproval.approvalStatus}, not APPROVED.`
    : null

  return CheckpointReplayExecutionCandidateSchema.parse({
    id: `cpec_${replayApproval?.approvalId ?? projectId}`,
    projectId,
    approvalId: replayApproval?.approvalId ?? null,
    approvalStatus: replayApproval?.approvalStatus ?? null,
    approvalVersion: replayApproval?.approvalVersion ?? null,
    checkpointId: replayApproval?.checkpointId ?? null,
    compileApprovalId: replayApproval?.compileApprovalId ?? null,
    status,
    canExecute: status === 'ready',
    blockedReason,
    targetAction: 'checkpoint_resume',
    targetEndpoint: null,
    executionPolicy: 'candidate_only_no_execution',
    evidence: replayApproval
      ? [
          { kind: 'approval', id: replayApproval.approvalId, label: replayApproval.approvalStatus },
          { kind: 'checkpoint', id: replayApproval.checkpointId, label: 'Replay checkpoint' },
          { kind: 'approval', id: replayApproval.compileApprovalId, label: 'Compile approval' },
        ]
      : [],
    createdAt: replayApproval?.requestedAt ?? null,
    generatedAt: Date.now(),
  })
}

function buildReplayDryRun(input: {
  projectId: string
  candidate: CheckpointReplayExecutionCandidate
  checkpoint: ProjectCheckpointRow | null
  currentSnapshot: ProjectRecoverySnapshot | null
}): CheckpointReplayDryRun {
  const blockedReasons: string[] = []
  const checkpointEventOrdinal = readSnapshotNumber(input.checkpoint?.snapshot, 'latestEventOrdinal')
  const currentEventOrdinal = input.currentSnapshot?.latestEventOrdinal ?? null

  if (input.candidate.status !== 'ready') {
    blockedReasons.push(input.candidate.blockedReason ?? 'Replay execution candidate is not ready.')
  }
  if (!input.checkpoint) {
    blockedReasons.push('Replay dry-run requires the checkpoint referenced by the ready candidate.')
  }

  const cursorDelta = checkpointEventOrdinal !== null && currentEventOrdinal !== null
    ? currentEventOrdinal - checkpointEventOrdinal
    : null
  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'

  return CheckpointReplayDryRunSchema.parse({
    id: `cpdr_${input.candidate.approvalId ?? input.projectId}`,
    projectId: input.projectId,
    candidateId: input.candidate.id,
    approvalId: input.candidate.approvalId,
    checkpointId: input.candidate.checkpointId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    checkpointEventOrdinal,
    currentEventOrdinal,
    cursorDelta,
    impacts: [
      {
        id: 'checkpoint-snapshot',
        domain: 'checkpoint',
        status: input.checkpoint ? 'simulated' : 'blocked',
        detail: input.checkpoint
          ? `Checkpoint ${input.checkpoint.id} would be inspected for a future resume gate.`
          : 'No checkpoint is available for simulation.',
        expectedWrites: 0,
      },
      {
        id: 'event-cursor-delta',
        domain: 'event_cursor',
        status: cursorDelta === null ? 'unchanged' : 'simulated',
        detail: `checkpoint=${checkpointEventOrdinal ?? 'unknown'} current=${currentEventOrdinal ?? 'unknown'} delta=${cursorDelta ?? 'unknown'}.`,
        expectedWrites: 0,
      },
      {
        id: 'runtime-plan-reference',
        domain: 'runtime_plan',
        status: input.candidate.compileApprovalId ? 'simulated' : 'blocked',
        detail: input.candidate.compileApprovalId
          ? `Compile approval ${input.candidate.compileApprovalId} would remain the runtime plan reference.`
          : 'No compile approval evidence is available.',
        expectedWrites: 0,
      },
      {
        id: 'approval-evidence',
        domain: 'approval',
        status: input.candidate.approvalStatus === 'APPROVED' ? 'simulated' : 'blocked',
        detail: input.candidate.approvalId
          ? `Replay approval ${input.candidate.approvalId} is ${input.candidate.approvalStatus ?? 'unknown'}.`
          : 'No replay approval evidence is available.',
        expectedWrites: 0,
      },
      {
        id: 'runner-state-policy',
        domain: 'runner_state',
        status: 'unchanged',
        detail: 'Dry-run does not dispatch AgentRunner, retry nodes, release leases, mutate queues, or resume checkpoints.',
        expectedWrites: 0,
      },
    ],
    executionPolicy: 'dry_run_only_no_execution',
    generatedAt: Date.now(),
  })
}

function latestReplayResumeApprovalForDryRun(
  approvals: ProjectApprovalRow[],
  checkpointReplayDryRunId: string,
): CheckpointReplayResumeApprovalRecord | null {
  const records = approvals
    .map(approvalToReplayResumeApprovalRecord)
    .filter((record): record is CheckpointReplayResumeApprovalRecord => record !== null)
    .filter((record) => record.checkpointReplayDryRunId === checkpointReplayDryRunId)
    .sort((a, b) => a.requestedAt - b.requestedAt)
  return records.at(-1) ?? null
}

function replayResumeApprovalStatus(
  dryRun: CheckpointReplayDryRun,
  resumeApproval: CheckpointReplayResumeApprovalRecord | null,
): GraphRunProjection['checkpointReplayResumeApprovalStatus'] {
  if (resumeApproval?.approvalStatus === 'APPROVED') return 'approved'
  if (resumeApproval?.approvalStatus === 'REQUESTED') return 'requested'
  return dryRun.status === 'ready' ? 'none' : 'blocked'
}

function approvalToReplayResumeApprovalRecord(approval: ProjectApprovalRow): CheckpointReplayResumeApprovalRecord | null {
  if (approval.request.kind !== CHECKPOINT_REPLAY_RESUME_APPROVAL_KIND) return null
  const parsed = CheckpointReplayResumeApprovalRecordSchema.safeParse({
    id: `cpra_resume_${approval.id}`,
    projectId: approval.projectId,
    approvalId: approval.id,
    approvalStatus: approval.status,
    approvalVersion: approval.version,
    checkpointReplayDryRunId: approval.request.checkpointReplayDryRunId,
    checkpointReplayCandidateId: approval.request.checkpointReplayCandidateId,
    candidateApprovalId: approval.request.candidateApprovalId,
    checkpointId: approval.request.checkpointId,
    requestedBy: approval.request.requestedBy ?? approval.resolvedBy ?? 'unknown',
    reason: approval.request.reason ?? null,
    requestedAt: approval.createdAt,
  })
  return parsed.success ? parsed.data : null
}

function buildReplayResumeExecutionGate(
  projectId: string,
  resumeApproval: CheckpointReplayResumeApprovalRecord | null,
): CheckpointReplayResumeExecutionGate {
  const blockedReasons: string[] = []
  if (resumeApproval && resumeApproval.approvalStatus !== 'APPROVED') {
    blockedReasons.push(`Replay resume approval is ${resumeApproval.approvalStatus}, not APPROVED.`)
  }
  const status = resumeApproval
    ? blockedReasons.length === 0 ? 'ready' : 'blocked'
    : 'none'

  return CheckpointReplayResumeExecutionGateSchema.parse({
    id: `cprx_${resumeApproval?.approvalId ?? projectId}`,
    projectId,
    status,
    canEnterExecutionGate: status === 'ready',
    blockedReasons,
    resumeApprovalId: resumeApproval?.approvalId ?? null,
    resumeApprovalStatus: resumeApproval?.approvalStatus ?? null,
    expectedApprovalVersion: resumeApproval?.approvalVersion ?? null,
    checkpointReplayDryRunId: resumeApproval?.checkpointReplayDryRunId ?? null,
    checkpointReplayCandidateId: resumeApproval?.checkpointReplayCandidateId ?? null,
    candidateApprovalId: resumeApproval?.candidateApprovalId ?? null,
    checkpointId: resumeApproval?.checkpointId ?? null,
    targetAction: 'checkpoint_resume',
    targetEndpoint: null,
    allowedRuntimeActions: ['operator_review_resume_gate'],
    forbiddenRuntimeActions: [
      'checkpoint_restore',
      'checkpoint_resume',
      'langgraph_adapter',
      'agentrunner_dispatch',
      'node_retry',
      'lease_release',
      'queue_mutation',
      'task_mutation',
      'recovery_decision_write',
      'remote_runner_execution',
    ],
    executionPolicy: 'approved_resume_gate_no_runner_execution',
    evidence: resumeApproval
      ? [
          { kind: 'approval', id: resumeApproval.approvalId, label: resumeApproval.approvalStatus },
          { kind: 'checkpoint', id: resumeApproval.checkpointId, label: 'Resume checkpoint' },
          { kind: 'approval', id: resumeApproval.candidateApprovalId, label: 'Replay approval' },
        ]
      : [],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeAdapterSpike(
  projectId: string,
  gate: CheckpointReplayResumeExecutionGate,
): CheckpointResumeAdapterSpike {
  const blockedReasons: string[] = []
  if (gate.status !== 'ready') {
    blockedReasons.push(gate.status === 'none'
      ? 'Checkpoint resume adapter spike requires an APPROVED replay resume execution gate.'
      : gate.blockedReasons[0] ?? 'Replay resume execution gate is blocked.')
  }
  if (!gate.resumeApprovalId) {
    blockedReasons.push('Resume approval id is required before adapter implementation.')
  }
  if (!gate.checkpointId) {
    blockedReasons.push('Checkpoint id is required before adapter implementation.')
  }

  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'
  return CheckpointResumeAdapterSpikeSchema.parse({
    id: `cras_${gate.resumeApprovalId ?? projectId}`,
    projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    resumeExecutionGateId: gate.id,
    resumeApprovalId: gate.resumeApprovalId,
    expectedApprovalVersion: gate.expectedApprovalVersion,
    checkpointId: gate.checkpointId,
    targetAction: 'checkpoint_resume',
    schemaDecision: {
      targetTable: 'project_recovery_decisions',
      requiredAction: 'checkpoint_resume',
      migrationRequired: true,
      reason: 'Current recovery decision actions do not include checkpoint_resume; real mutation needs an explicit action and reducer contract.',
    },
    versionGuard: {
      approvalExpectedVersion: gate.expectedApprovalVersion,
      singleProject: true,
      singleCheckpoint: true,
      staleVersionBehavior: 'reject',
    },
    auditPlan: [
      'Record resume approval id, expected approval version, checkpoint id, actor, and reason.',
      'Mark approval EXECUTED only in the future mutating adapter after the checkpoint resume decision is durably recorded.',
      'Keep an append-only event or decision trail that links back to replay dry-run and resume execution gate evidence.',
    ],
    rollbackPlan: [
      'Keep the pre-resume checkpoint id before any future mutation.',
      'Reject stale approval versions and repeated execution attempts.',
      'If future adapter fails verification, block further resume attempts and require a fresh dry-run plus approval.',
    ],
    forbiddenRuntimeActions: gate.forbiddenRuntimeActions,
    executionPolicy: 'adapter_spike_only_no_mutation',
    evidence: gate.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeDecisionSchemaGate(
  projectId: string,
  spike: CheckpointResumeAdapterSpike,
): CheckpointResumeDecisionSchemaGate {
  const actionSupported = RECOVERY_DECISION_ACTIONS.includes('checkpoint_resume')
  const validationChecks: CheckpointResumeDecisionSchemaGate['validationChecks'] = [
    {
      id: 'adapter-spike-ready',
      status: spike.status === 'ready' ? 'pass' : 'fail',
      detail: spike.status === 'ready'
        ? `Adapter spike ${spike.id} is ready.`
        : `Adapter spike ${spike.id} is ${spike.status}.`,
    },
    {
      id: 'checkpoint-resume-action-supported',
      status: actionSupported ? 'pass' : 'fail',
      detail: actionSupported
        ? 'Recovery decision action checkpoint_resume is supported by the schema boundary.'
        : 'Recovery decision action checkpoint_resume is not supported by the schema boundary.',
    },
    {
      id: 'approval-version-present',
      status: spike.expectedApprovalVersion !== null ? 'pass' : 'fail',
      detail: spike.expectedApprovalVersion !== null
        ? `Expected approval version ${spike.expectedApprovalVersion} is available.`
        : 'Expected approval version is required before a future mutating adapter.',
    },
    {
      id: 'checkpoint-id-present',
      status: spike.checkpointId ? 'pass' : 'fail',
      detail: spike.checkpointId
        ? `Checkpoint ${spike.checkpointId} is available for future decision payloads.`
        : 'Checkpoint id is required before a future mutating adapter.',
    },
  ]
  const blockedReasons = [
    ...spike.blockedReasons,
    ...validationChecks.filter((check) => check.status === 'fail').map((check) => check.detail),
  ]
  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'

  return CheckpointResumeDecisionSchemaGateSchema.parse({
    id: `crdsg_${spike.resumeApprovalId ?? projectId}`,
    projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    adapterSpikeId: spike.id,
    resumeApprovalId: spike.resumeApprovalId,
    expectedApprovalVersion: spike.expectedApprovalVersion,
    checkpointId: spike.checkpointId,
    targetTable: 'project_recovery_decisions',
    targetAction: 'checkpoint_resume',
    actionSupported,
    futureWriteContract: {
      requiredFields: ['projectId', 'checkpointId', 'action', 'status', 'actorId', 'reason', 'payload', 'createdAt'],
      requiredPayloadFields: ['resumeApprovalId', 'expectedApprovalVersion', 'checkpointId', 'adapterSpikeId'],
      allowedStatuses: ['applied', 'noop', 'failed'],
      idempotency: 'approval_version_plus_checkpoint',
    },
    validationChecks,
    executionPolicy: 'schema_gate_only_no_mutation',
    evidence: spike.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeWritePlan(
  projectId: string,
  gate: CheckpointResumeDecisionSchemaGate,
): CheckpointResumeWritePlan {
  const validationChecks: CheckpointResumeWritePlan['validationChecks'] = [
    {
      id: 'schema-gate-ready',
      status: gate.status === 'ready' ? 'pass' : 'fail',
      detail: gate.status === 'ready' ? `Schema gate ${gate.id} is ready.` : `Schema gate ${gate.id} is ${gate.status}.`,
    },
    {
      id: 'resume-approval-present',
      status: gate.resumeApprovalId ? 'pass' : 'fail',
      detail: gate.resumeApprovalId ? `Resume approval ${gate.resumeApprovalId} is available.` : 'Resume approval id is required.',
    },
    {
      id: 'expected-version-present',
      status: gate.expectedApprovalVersion !== null ? 'pass' : 'fail',
      detail: gate.expectedApprovalVersion !== null
        ? `Expected approval version ${gate.expectedApprovalVersion} is available.`
        : 'Expected approval version is required.',
    },
    {
      id: 'checkpoint-id-present',
      status: gate.checkpointId ? 'pass' : 'fail',
      detail: gate.checkpointId ? `Checkpoint ${gate.checkpointId} is available.` : 'Checkpoint id is required.',
    },
  ]
  const blockedReasons = [
    ...gate.blockedReasons,
    ...validationChecks.filter((check) => check.status === 'fail').map((check) => check.detail),
  ]
  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'
  const idempotencyKey = gate.resumeApprovalId && gate.expectedApprovalVersion !== null && gate.checkpointId
    ? `checkpoint_resume:${projectId}:${gate.checkpointId}:${gate.resumeApprovalId}:v${gate.expectedApprovalVersion}`
    : null

  return CheckpointResumeWritePlanSchema.parse({
    id: `crwp_${gate.resumeApprovalId ?? projectId}`,
    projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    schemaGateId: gate.id,
    resumeApprovalId: gate.resumeApprovalId,
    expectedApprovalVersion: gate.expectedApprovalVersion,
    checkpointId: gate.checkpointId,
    targetAction: 'checkpoint_resume',
    idempotencyKey,
    decisionPlan: {
      table: 'project_recovery_decisions',
      action: 'checkpoint_resume',
      status: 'applied',
      checkpointId: gate.checkpointId,
      payload: {
        resumeApprovalId: gate.resumeApprovalId,
        expectedApprovalVersion: gate.expectedApprovalVersion,
        checkpointId: gate.checkpointId,
        schemaGateId: gate.id,
      },
    },
    approvalExecutionPlan: {
      approvalId: gate.resumeApprovalId,
      expectedVersion: gate.expectedApprovalVersion,
      nextStatus: 'EXECUTED',
      executeAfterDecisionWrite: true,
    },
    writeOrder: [
      'verify_approval_version',
      'insert_checkpoint_resume_decision',
      'mark_resume_approval_executed',
      'append_audit_evidence',
      'verify_resume_result',
    ],
    rollbackPrerequisites: [
      'Capture pre-resume checkpoint id before any future mutation.',
      'Reject stale approval versions before writing the recovery decision.',
      'Require a fresh dry-run and resume approval after any failed future resume attempt.',
    ],
    validationChecks,
    forbiddenRuntimeActions: [
      'checkpoint_restore',
      'langgraph_adapter',
      'agentrunner_dispatch',
      'node_retry',
      'lease_release',
      'queue_mutation',
      'task_mutation',
      'remote_runner_execution',
    ],
    executionPolicy: 'write_plan_only_no_mutation',
    evidence: gate.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeExecutionDryRun(
  projectId: string,
  plan: CheckpointResumeWritePlan,
  recoveryDecisions: ProjectRecoveryDecisionRow[],
): CheckpointResumeExecutionDryRun {
  const plannedPayloadComplete = Boolean(
    plan.decisionPlan.payload.resumeApprovalId
    && plan.decisionPlan.payload.expectedApprovalVersion
    && plan.decisionPlan.payload.checkpointId,
  )
  const duplicateDecision = recoveryDecisions.find((decision) => {
    if (decision.action !== 'checkpoint_resume') return false
    return decision.checkpointId === plan.checkpointId
      && decision.payload.resumeApprovalId === plan.resumeApprovalId
      && decision.payload.expectedApprovalVersion === plan.expectedApprovalVersion
  }) ?? null
  const validationChecks: CheckpointResumeExecutionDryRun['validationChecks'] = [
    {
      id: 'write-plan-ready',
      status: plan.status === 'ready' ? 'pass' : 'fail',
      detail: plan.status === 'ready' ? `Write plan ${plan.id} is ready.` : `Write plan ${plan.id} is ${plan.status}.`,
    },
    {
      id: 'idempotency-key-present',
      status: plan.idempotencyKey ? 'pass' : 'fail',
      detail: plan.idempotencyKey ? `Idempotency key ${plan.idempotencyKey} is available.` : 'Idempotency key is required.',
    },
    {
      id: 'no-duplicate-resume-decision',
      status: duplicateDecision ? 'fail' : 'pass',
      detail: duplicateDecision
        ? `Matching checkpoint_resume decision already exists: ${duplicateDecision.id}.`
        : 'No matching checkpoint_resume decision exists.',
    },
    {
      id: 'decision-payload-complete',
      status: plannedPayloadComplete ? 'pass' : 'fail',
      detail: plannedPayloadComplete
        ? 'Future decision payload includes resume approval, expected version, and checkpoint id.'
        : 'Future decision payload is missing required resume fields.',
    },
  ]
  const blockedReasons = [
    ...plan.blockedReasons,
    ...validationChecks.filter((check) => check.status === 'fail').map((check) => check.detail),
  ]
  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'

  return CheckpointResumeExecutionDryRunSchema.parse({
    id: `cred_${plan.resumeApprovalId ?? projectId}`,
    projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    writePlanId: plan.id,
    idempotencyKey: plan.idempotencyKey,
    duplicateDecisionId: duplicateDecision?.id ?? null,
    resumeApprovalId: plan.resumeApprovalId,
    expectedApprovalVersion: plan.expectedApprovalVersion,
    checkpointId: plan.checkpointId,
    validationChecks,
    impacts: [
      {
        id: 'checkpoint-resume-decision',
        domain: 'recovery_decision',
        status: status === 'ready' ? 'simulated' : 'blocked',
        detail: status === 'ready'
          ? `Would insert checkpoint_resume decision for checkpoint ${plan.checkpointId}.`
          : 'Recovery decision write remains blocked.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'resume-approval-execute',
        domain: 'approval',
        status: status === 'ready' ? 'simulated' : 'blocked',
        detail: status === 'ready'
          ? `Would mark resume approval ${plan.resumeApprovalId} EXECUTED after decision write.`
          : 'Approval execute remains blocked.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'audit-evidence',
        domain: 'audit_event',
        status: status === 'ready' ? 'simulated' : 'blocked',
        detail: 'Future adapter must append audit evidence after durable decision and approval execution.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'checkpoint-state',
        domain: 'checkpoint',
        status: 'unchanged',
        detail: 'Dry-run does not restore checkpoint state.',
        expectedWrites: 0,
      },
      {
        id: 'runner-state',
        domain: 'runner_state',
        status: 'unchanged',
        detail: 'Dry-run does not dispatch runners, retry nodes, release leases, or mutate queues.',
        expectedWrites: 0,
      },
    ],
    rollbackPrerequisites: plan.rollbackPrerequisites,
    executionPolicy: 'execution_dry_run_only_no_mutation',
    evidence: plan.evidence,
    generatedAt: Date.now(),
  })
}

function checkpointResumeMutationProjection(
  dryRun: CheckpointResumeExecutionDryRun,
  recoveryDecisions: ProjectRecoveryDecisionRow[],
): { status: GraphRunProjection['checkpointResumeMutationStatus']; issueCount: number; decisionId: string | null } {
  const resumeDecisions = recoveryDecisions.filter((entry) => entry.action === 'checkpoint_resume')
  const decision = resumeDecisions.find((entry) => {
    if (entry.action !== 'checkpoint_resume') return false
    return entry.checkpointId === dryRun.checkpointId
      && entry.payload.resumeApprovalId === dryRun.resumeApprovalId
      && entry.payload.expectedApprovalVersion === dryRun.expectedApprovalVersion
  }) ?? resumeDecisions[0] ?? null
  if (decision) return { status: 'executed', issueCount: 0, decisionId: decision.id }
  if (dryRun.status === 'ready') return { status: 'ready', issueCount: 0, decisionId: null }
  return { status: 'blocked', issueCount: dryRun.issueCount, decisionId: null }
}

function checkpointResumePostMutationVerifyProjection(input: {
  recoveryDecisions: ProjectRecoveryDecisionRow[]
  approvals: ProjectApprovalRow[]
  projectEvents: ProjectEventRow[]
  projectOutbox: ProjectEventOutboxRow[]
  graphProjectionStatus: GraphRunProjection['checkpointResumeMutationStatus']
}): { status: GraphRunProjection['checkpointResumePostMutationVerifyStatus']; issueCount: number; auditEventId: string | null } {
  const decision = input.recoveryDecisions.find(isCheckpointResumeMutationDecision) ?? null
  const resumeApprovalId = typeof decision?.payload.resumeApprovalId === 'string' ? decision.payload.resumeApprovalId : null
  const idempotencyKey = typeof decision?.payload.idempotencyKey === 'string' ? decision.payload.idempotencyKey : null
  const approval = resumeApprovalId
    ? input.approvals.find((entry) => entry.id === resumeApprovalId) ?? null
    : null
  const auditEvent = idempotencyKey
    ? input.projectEvents.find((event) => event.idempotencyKey === `checkpoint.resume.executed:${idempotencyKey}`) ?? null
    : null
  const outbox = auditEvent
    ? input.projectOutbox.find((entry) => entry.eventId === auditEvent.id) ?? null
    : null
  const issueCount = [
    decision ? null : 'decision',
    approval?.status === 'EXECUTED' ? null : 'approval',
    auditEvent ? null : 'audit',
    outbox ? null : 'outbox',
    input.graphProjectionStatus === 'executed' ? null : 'projection',
  ].filter(Boolean).length
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: auditEvent?.id ?? null,
  }
}

function findCheckpointResumeDecisionForVerification(
  decisions: ProjectRecoveryDecisionRow[],
  approvalId: string | null,
): ProjectRecoveryDecisionRow | null {
  const resumeDecisions = decisions.filter(isCheckpointResumeMutationDecision)
  if (!approvalId) return resumeDecisions[0] ?? null
  return resumeDecisions.find((decision) => decision.payload.resumeApprovalId === approvalId) ?? null
}

function buildCheckpointResumePostMutationVerification(input: {
  projectId: string
  decision: ProjectRecoveryDecisionRow | null
  approval: ProjectApprovalRow | null
  auditEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeMutationStatus'] | null
}): CheckpointResumePostMutationVerification {
  const resumeApprovalId = typeof input.decision?.payload.resumeApprovalId === 'string'
    ? input.decision.payload.resumeApprovalId
    : input.approval?.id ?? null
  const expectedApprovalVersion = typeof input.decision?.payload.expectedApprovalVersion === 'number'
    ? input.decision.payload.expectedApprovalVersion
    : null
  const checks: CheckpointResumePostMutationVerification['checks'] = [
    {
      id: 'checkpoint-resume-decision-present',
      status: input.decision ? 'pass' : 'fail',
      detail: input.decision
        ? `checkpoint_resume decision ${input.decision.id} exists.`
        : 'checkpoint_resume recovery decision is required.',
      evidenceId: input.decision?.id ?? null,
    },
    {
      id: 'resume-approval-executed',
      status: input.approval?.status === 'EXECUTED' ? 'pass' : 'fail',
      detail: input.approval
        ? `Resume approval ${input.approval.id} is ${input.approval.status} at version ${input.approval.version}.`
        : 'Resume approval evidence is required.',
      evidenceId: input.approval?.id ?? null,
    },
    {
      id: 'audit-event-present',
      status: input.auditEvent?.type === CHECKPOINT_RESUME_EXECUTED_EVENT ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Audit event ${input.auditEvent.id} exists for ${CHECKPOINT_RESUME_EXECUTED_EVENT}.`
        : `Audit event ${CHECKPOINT_RESUME_EXECUTED_EVENT} is required.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Outbox ${input.outbox.id} exists for audit event ${input.outbox.eventId}.`
        : 'Project replay outbox entry is required for the audit event.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus
        ? `Graph projection reports mutation ${input.graphProjectionStatus}.`
        : 'Graph projection is unavailable.',
      evidenceId: input.decision?.id ?? null,
    },
    {
      id: 'runtime-still-gated',
      status: 'pass',
      detail: 'Verification does not restore checkpoints, dispatch runners, retry nodes, mutate queues, release leases, or call LangGraph.',
      evidenceId: null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumePostMutationVerificationSchema.parse({
    id: `crpv_${input.decision?.id ?? resumeApprovalId ?? input.projectId}`,
    projectId: input.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    recoveryDecisionId: input.decision?.id ?? null,
    resumeApprovalId,
    approvalStatus: input.approval?.status ?? null,
    approvalVersion: input.approval?.version ?? expectedApprovalVersion,
    checkpointId: input.decision?.checkpointId ?? null,
    auditEventId: input.auditEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
    executionPolicy: 'post_mutation_verify_only_no_runtime_resume',
    evidence: [
      ...(input.decision ? [{ kind: 'checkpoint' as const, id: input.decision.id, label: 'checkpoint_resume decision' }] : []),
      ...(input.approval ? [{ kind: 'approval' as const, id: input.approval.id, label: input.approval.status }] : []),
      ...(input.auditEvent ? [{ kind: 'event' as const, id: input.auditEvent.id, label: CHECKPOINT_RESUME_EXECUTED_EVENT }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function checkpointResumeRestoreReadinessProjection(input: {
  project: ProjectRow
  tasks: ProjectTaskRow[]
  checkpoints: ProjectCheckpointRow[]
  recoveryDecisions: ProjectRecoveryDecisionRow[]
  postMutationVerifyStatus: GraphRunProjection['checkpointResumePostMutationVerifyStatus']
  postMutationVerifyIssueCount: number
  currentEventOrdinal: number | null
}): {
  status: GraphRunProjection['checkpointResumeRestoreReadinessStatus']
  issueCount: number
  checkpointId: string | null
  projectId: string
  recoveryDecisionId: string | null
  resumeApprovalId: string | null
} {
  const decision = input.recoveryDecisions.find(isCheckpointResumeMutationDecision) ?? null
  const checkpoint = decision?.checkpointId
    ? input.checkpoints.find((entry) => entry.id === decision.checkpointId) ?? null
    : null
  const checkpointEventOrdinal = readSnapshotNumber(checkpoint?.snapshot, 'latestEventOrdinal')
  const checkpointProjectVersion = readSnapshotNumber(checkpoint?.snapshot, 'projectVersion')
  const activeLeaseTaskIds = activeRunnerLeaseTaskIds(input.tasks, Date.now())
  const preResumeCheckpointId = decision && checkpoint && checkpoint.createdAt <= decision.createdAt ? checkpoint.id : null
  const issueCount = [
    input.postMutationVerifyStatus === 'ready' && input.postMutationVerifyIssueCount === 0 ? null : 'verification',
    checkpoint && checkpointEventOrdinal !== null ? null : 'checkpoint',
    checkpointEventOrdinal !== null && input.currentEventOrdinal !== null && input.currentEventOrdinal >= checkpointEventOrdinal ? null : 'event-cursor',
    checkpointProjectVersion !== null && checkpointProjectVersion === input.project.version ? null : 'project-version',
    activeLeaseTaskIds.length === 0 ? null : 'runner-lease',
    preResumeCheckpointId ? null : 'pre-resume-checkpoint',
  ].filter(Boolean).length
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    checkpointId: checkpoint?.id ?? null,
    projectId: input.project.id,
    recoveryDecisionId: decision?.id ?? null,
    resumeApprovalId: typeof decision?.payload.resumeApprovalId === 'string' ? decision.payload.resumeApprovalId : null,
  }
}

function buildCheckpointResumeRestoreReadiness(input: {
  projectId: string
  project: ProjectRow
  tasks: ProjectTaskRow[]
  checkpoint: ProjectCheckpointRow | null
  decision: ProjectRecoveryDecisionRow | null
  verification: CheckpointResumePostMutationVerification
  currentSnapshot: ProjectRecoverySnapshot
}): CheckpointResumeRestoreReadiness {
  const checkpointEventOrdinal = readSnapshotNumber(input.checkpoint?.snapshot, 'latestEventOrdinal')
  const checkpointProjectVersion = readSnapshotNumber(input.checkpoint?.snapshot, 'projectVersion')
  const currentEventOrdinal = input.currentSnapshot.latestEventOrdinal
  const cursorDelta = checkpointEventOrdinal !== null && currentEventOrdinal !== null
    ? currentEventOrdinal - checkpointEventOrdinal
    : null
  const activeLeaseTaskIds = activeRunnerLeaseTaskIds(input.tasks, Date.now())
  const preResumeCheckpointId = input.decision && input.checkpoint && input.checkpoint.createdAt <= input.decision.createdAt
    ? input.checkpoint.id
    : null
  const checks: CheckpointResumeRestoreReadiness['checks'] = [
    {
      id: 'post-mutation-verification-ready',
      status: input.verification.status === 'ready' && input.verification.issueCount === 0 ? 'pass' : 'fail',
      detail: input.verification.status === 'ready' && input.verification.issueCount === 0
        ? `Post-mutation verification ${input.verification.id} is ready.`
        : `Post-mutation verification ${input.verification.id} is ${input.verification.status} with ${input.verification.issueCount} issues.`,
      evidenceId: input.verification.id,
    },
    {
      id: 'checkpoint-snapshot-present',
      status: input.checkpoint && checkpointEventOrdinal !== null ? 'pass' : 'fail',
      detail: input.checkpoint
        ? `Checkpoint ${input.checkpoint.id} snapshot is ${checkpointEventOrdinal !== null ? 'available' : 'missing latestEventOrdinal'}.`
        : 'Referenced checkpoint is required before restore readiness.',
      evidenceId: input.checkpoint?.id ?? null,
    },
    {
      id: 'event-cursor-not-regressed',
      status: checkpointEventOrdinal !== null && currentEventOrdinal !== null && currentEventOrdinal >= checkpointEventOrdinal ? 'pass' : 'fail',
      detail: checkpointEventOrdinal !== null && currentEventOrdinal !== null
        ? `Current event cursor ${currentEventOrdinal} vs checkpoint cursor ${checkpointEventOrdinal}.`
        : 'Current and checkpoint event cursors are required.',
      evidenceId: input.checkpoint?.id ?? null,
    },
    {
      id: 'project-version-compatible',
      status: checkpointProjectVersion !== null && checkpointProjectVersion === input.project.version ? 'pass' : 'fail',
      detail: checkpointProjectVersion !== null
        ? `Checkpoint project version ${checkpointProjectVersion}; current project version ${input.project.version}.`
        : 'Checkpoint snapshot projectVersion is required.',
      evidenceId: input.checkpoint?.id ?? null,
    },
    {
      id: 'runner-idle-or-paused',
      status: activeLeaseTaskIds.length === 0 ? 'pass' : 'fail',
      detail: activeLeaseTaskIds.length === 0
        ? 'No active task leases are present for this project.'
        : `Active task leases block restore readiness: ${activeLeaseTaskIds.join(', ')}.`,
      evidenceId: activeLeaseTaskIds[0] ?? null,
    },
    {
      id: 'pre-resume-checkpoint-present',
      status: preResumeCheckpointId ? 'pass' : 'fail',
      detail: preResumeCheckpointId
        ? `Pre-resume checkpoint ${preResumeCheckpointId} is available before the resume decision.`
        : 'A pre-resume checkpoint must be available before runtime restore.',
      evidenceId: preResumeCheckpointId,
    },
    {
      id: 'runtime-still-gated',
      status: 'pass',
      detail: 'Restore readiness does not restore checkpoints, mutate tasks, dispatch runners, retry nodes, mutate queues, or call LangGraph.',
      evidenceId: null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)
  return CheckpointResumeRestoreReadinessSchema.parse({
    id: `crrr_${input.verification.recoveryDecisionId ?? input.verification.resumeApprovalId ?? input.projectId}`,
    projectId: input.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    postMutationVerificationId: input.verification.id,
    postMutationVerificationStatus: input.verification.status,
    recoveryDecisionId: input.verification.recoveryDecisionId,
    resumeApprovalId: input.verification.resumeApprovalId,
    checkpointId: input.checkpoint?.id ?? input.verification.checkpointId,
    checkpointSnapshotAvailable: Boolean(input.checkpoint && checkpointEventOrdinal !== null),
    checkpointEventOrdinal,
    currentEventOrdinal,
    cursorDelta,
    checkpointProjectVersion,
    currentProjectVersion: input.project.version,
    activeLeaseTaskIds,
    preResumeCheckpointId,
    checks,
    forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
    executionPolicy: 'restore_readiness_only_no_runtime_resume',
    evidence: [
      ...input.verification.evidence,
      ...(input.checkpoint ? [{ kind: 'checkpoint' as const, id: input.checkpoint.id, label: input.checkpoint.label }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function checkpointResumeRestoreExecutionPlanProjection(
  readiness: {
    status: GraphRunProjection['checkpointResumeRestoreReadinessStatus']
    issueCount: number
    checkpointId: string | null
    projectId: string
    recoveryDecisionId: string | null
    resumeApprovalId: string | null
  },
): { status: GraphRunProjection['checkpointResumeRestoreExecutionPlanStatus']; issueCount: number; idempotencyKey: string | null } {
  return {
    status: readiness.status === 'ready' && readiness.issueCount === 0 ? 'ready' : 'blocked',
    issueCount: readiness.status === 'ready' ? 0 : Math.max(1, readiness.issueCount),
    idempotencyKey: readiness.status === 'ready' && readiness.checkpointId && readiness.recoveryDecisionId && readiness.resumeApprovalId
      ? `checkpoint_restore:${readiness.projectId}:${readiness.checkpointId}:${readiness.recoveryDecisionId}:${readiness.resumeApprovalId}`
      : null,
  }
}

function buildCheckpointResumeRestoreExecutionPlan(
  readiness: CheckpointResumeRestoreReadiness,
): CheckpointResumeRestoreExecutionPlan {
  const status = readiness.status === 'ready' && readiness.issueCount === 0 ? 'ready' : 'blocked'
  const blockedReasons = status === 'ready'
    ? []
    : [
        `Restore readiness ${readiness.id} is ${readiness.status} with ${readiness.issueCount} issues.`,
        ...readiness.blockedReasons,
      ]
  const idempotencyKey = status === 'ready' && readiness.checkpointId && readiness.recoveryDecisionId && readiness.resumeApprovalId
    ? `checkpoint_restore:${readiness.projectId}:${readiness.checkpointId}:${readiness.recoveryDecisionId}:${readiness.resumeApprovalId}`
    : null

  return CheckpointResumeRestoreExecutionPlanSchema.parse({
    id: `crrep_${readiness.recoveryDecisionId ?? readiness.resumeApprovalId ?? readiness.projectId}`,
    projectId: readiness.projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    restoreReadinessId: readiness.id,
    restoreReadinessStatus: readiness.status,
    recoveryDecisionId: readiness.recoveryDecisionId,
    resumeApprovalId: readiness.resumeApprovalId,
    checkpointId: readiness.checkpointId,
    idempotencyKey,
    touchedDomains: [
      {
        id: 'checkpoint_snapshot',
        mode: status === 'ready' ? 'future_write' : 'read',
        detail: readiness.checkpointId
          ? `Would apply checkpoint snapshot ${readiness.checkpointId} after final operator confirmation.`
          : 'Checkpoint snapshot is unavailable.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'project_event_cursor',
        mode: status === 'ready' ? 'future_write' : 'read',
        detail: readiness.cursorDelta !== null
          ? `Would reconcile event cursor from checkpoint delta ${readiness.cursorDelta}.`
          : 'Event cursor delta is unavailable.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'project_status_version',
        mode: status === 'ready' ? 'future_write' : 'read',
        detail: `Would verify project version ${readiness.currentProjectVersion ?? 'unknown'} before applying restored projection.`,
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'runner_state',
        mode: 'unchanged',
        detail: 'Runner queues, task leases, retries, and AgentRunner dispatch remain unchanged by this plan.',
        expectedWrites: 0,
      },
      {
        id: 'audit_evidence',
        mode: status === 'ready' ? 'future_write' : 'read',
        detail: 'Would append checkpoint.resume.restore_planned / restored audit evidence in a future mutation gate.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
    ],
    writeOrder: [
      'verify_restore_readiness',
      'capture_pre_restore_snapshot',
      'apply_checkpoint_snapshot',
      'advance_project_event_cursor',
      'append_restore_audit_event',
      'mark_restore_decision_applied',
      'verify_restored_projection',
    ],
    rollbackPrerequisites: [
      'A fresh pre-restore checkpoint must be captured immediately before any future restore mutation.',
      'The restore mutation must be idempotent by project, checkpoint, recovery decision, and resume approval.',
      'Audit evidence must be appended after restore and before any runner dispatch is reconsidered.',
    ],
    humanConfirmationPoints: [
      'Operator must review checkpoint snapshot, cursor delta, and project version before mutation.',
      'Operator must confirm no active runner lease exists at execution time.',
      'Operator must approve any later AgentRunner dispatch in a separate gate.',
    ],
    forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
    executionPolicy: 'restore_execution_plan_only_no_mutation',
    evidence: readiness.evidence,
    generatedAt: Date.now(),
  })
}

function checkpointResumeRestoreMutationDryRunProjection(
  plan: { status: GraphRunProjection['checkpointResumeRestoreExecutionPlanStatus']; issueCount: number; idempotencyKey: string | null },
): { status: GraphRunProjection['checkpointResumeRestoreMutationDryRunStatus']; issueCount: number; idempotencyKey: string | null } {
  return {
    status: plan.status === 'ready' && plan.issueCount === 0 ? 'ready' : 'blocked',
    issueCount: plan.status === 'ready' ? 0 : Math.max(1, plan.issueCount),
    idempotencyKey: plan.status === 'ready' ? plan.idempotencyKey : null,
  }
}

function checkpointResumeRestoreMutationProjection(
  dryRun: { status: GraphRunProjection['checkpointResumeRestoreMutationDryRunStatus']; issueCount: number; idempotencyKey: string | null },
  projectEvents: ProjectEventRow[],
): { status: GraphRunProjection['checkpointResumeRestoreMutationStatus']; issueCount: number; auditEventId: string | null } {
  const event = dryRun.idempotencyKey
    ? projectEvents.find((entry) => entry.idempotencyKey === `checkpoint.resume.restore:${dryRun.idempotencyKey}`) ?? null
    : null
  if (event) {
    return { status: 'executed', issueCount: 0, auditEventId: event.id }
  }
  return {
    status: dryRun.status === 'ready' && dryRun.issueCount === 0 ? 'ready' : 'blocked',
    issueCount: dryRun.status === 'ready' ? 0 : Math.max(1, dryRun.issueCount),
    auditEventId: null,
  }
}

function checkpointResumeRestorePostMutationVerifyProjection(input: {
  recoveryDecisions: ProjectRecoveryDecisionRow[]
  projectEvents: ProjectEventRow[]
  projectOutbox: ProjectEventOutboxRow[]
  graphProjectionStatus: GraphRunProjection['checkpointResumeRestoreMutationStatus']
}): { status: GraphRunProjection['checkpointResumeRestorePostMutationVerifyStatus']; issueCount: number; auditEventId: string | null } {
  const restoreDecision = input.recoveryDecisions.find(isCheckpointResumeRestoreIntentDecision) ?? null
  const sourceDecisionId = stringPayload(restoreDecision?.payload, 'sourceRecoveryDecisionId')
  const idempotencyKey = stringPayload(restoreDecision?.payload, 'restoreIdempotencyKey')
  const sourceDecision = sourceDecisionId
    ? input.recoveryDecisions.find((entry) => entry.id === sourceDecisionId && isCheckpointResumeMutationDecision(entry)) ?? null
    : null
  const auditEvent = idempotencyKey
    ? input.projectEvents.find((event) => event.idempotencyKey === `checkpoint.resume.restore:${idempotencyKey}`) ?? null
    : null
  const outbox = auditEvent
    ? input.projectOutbox.find((entry) => entry.eventId === auditEvent.id) ?? null
    : null
  const issueCount = [
    restoreDecision ? null : 'restore-decision',
    sourceDecision ? null : 'source-decision',
    auditEvent ? null : 'audit',
    outbox ? null : 'outbox',
    input.graphProjectionStatus === 'executed' ? null : 'graph',
  ].filter(Boolean).length
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: auditEvent?.id ?? null,
  }
}

function checkpointResumeCheckpointRestoreAdapterProjection(input: {
  checkpoints: ProjectCheckpointRow[]
  postMutationVerifyStatus: GraphRunProjection['checkpointResumeRestorePostMutationVerifyStatus']
  postMutationVerifyIssueCount: number
  checkpointId: string | null
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreAdapterStatus']
  issueCount: number
  checkpointId: string | null
} {
  const checkpoint = input.checkpointId
    ? input.checkpoints.find((entry) => entry.id === input.checkpointId) ?? null
    : null
  const checkpointReadable = Boolean(checkpoint && readSnapshotNumber(checkpoint.snapshot, 'projectVersion') !== null)
  const issueCount = [
    input.postMutationVerifyStatus === 'ready' && input.postMutationVerifyIssueCount === 0 ? null : 'verification',
    checkpointReadable ? null : 'checkpoint',
  ].filter(Boolean).length

  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    checkpointId: checkpoint?.id ?? null,
  }
}

function checkpointResumeCheckpointRestorePostAdapterVerifyProjection(input: {
  recoveryDecisions: ProjectRecoveryDecisionRow[]
  projectEvents: ProjectEventRow[]
  projectOutbox: ProjectEventOutboxRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestorePostAdapterVerifyStatus']
  issueCount: number
  auditEventId: string | null
} {
  const decision = input.recoveryDecisions.find(isCheckpointRestoreAppliedDecision) ?? null
  const idempotencyKey = stringPayload(decision?.payload, 'idempotencyKey')
  const auditEvent = idempotencyKey
    ? input.projectEvents.find((event) => event.idempotencyKey === `checkpoint.resume.checkpoint_restore:${idempotencyKey}`) ?? null
    : null
  const outbox = auditEvent
    ? input.projectOutbox.find((entry) => entry.eventId === auditEvent.id) ?? null
    : null
  const restoredProjection = restoredProjectionFromPayload(decision?.payload)
  const issueCount = [
    decision ? null : 'decision',
    auditEvent ? null : 'audit',
    outbox ? null : 'outbox',
    restoredProjection.projectVersion !== null && restoredProjection.latestEventOrdinal !== null ? null : 'projection',
  ].filter(Boolean).length

  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: auditEvent?.id ?? null,
  }
}

function checkpointResumeCheckpointRestoreRuntimeReadinessProjection(input: {
  projectId: string
  recoveryDecisions: ProjectRecoveryDecisionRow[]
  approvals: ProjectApprovalRow[]
  tasks: ProjectTaskRow[]
  postAdapterVerifyStatus: GraphRunProjection['checkpointResumeCheckpointRestorePostAdapterVerifyStatus']
  postAdapterVerifyIssueCount: number
}): {
  projectId: string
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeReadinessStatus']
  issueCount: number
  checkpointId: string | null
  checkpointRestoreDecisionId: string | null
  resumeApprovalId: string | null
} {
  const decision = input.recoveryDecisions.find(isCheckpointRestoreAppliedDecision) ?? null
  const restoredProjection = restoredProjectionFromPayload(decision?.payload)
  const resumeApprovalId = stringPayload(decision?.payload, 'resumeApprovalId')
  const resumeApproval = resumeApprovalId
    ? input.approvals.find((approval) => approval.id === resumeApprovalId) ?? null
    : null
  const activeLeaseTaskIds = activeRunnerLeaseTaskIds(input.tasks, Date.now())
  const issueCount = [
    input.postAdapterVerifyStatus === 'ready' && input.postAdapterVerifyIssueCount === 0 ? null : 'post-adapter-verification',
    restoredProjection.projectVersion !== null ? null : 'restored-project-version',
    restoredProjection.latestEventOrdinal !== null ? null : 'restored-event-cursor',
    resumeApproval?.status === 'EXECUTED' ? null : 'resume-approval',
    activeLeaseTaskIds.length === 0 ? null : 'task-lease',
  ].filter(Boolean).length

  return {
    projectId: input.projectId,
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    checkpointId: decision?.checkpointId ?? stringPayload(decision?.payload, 'checkpointId'),
    checkpointRestoreDecisionId: decision?.id ?? null,
    resumeApprovalId,
  }
}

function checkpointResumeCheckpointRestoreRuntimeExecutionPlanProjection(
  readiness: {
    projectId: string
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeReadinessStatus']
    issueCount: number
    checkpointId: string | null
    checkpointRestoreDecisionId: string | null
    resumeApprovalId: string | null
  },
): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  const idempotencyKey = readiness.status === 'ready' && readiness.checkpointId && readiness.checkpointRestoreDecisionId && readiness.resumeApprovalId
    ? checkpointRestoreRuntimeResumeIdempotencyKey({
        projectId: readiness.projectId,
        checkpointId: readiness.checkpointId,
        checkpointRestoreDecisionId: readiness.checkpointRestoreDecisionId,
        resumeApprovalId: readiness.resumeApprovalId,
      })
    : null
  return {
    status: readiness.status === 'ready' && readiness.issueCount === 0 ? 'ready' : 'blocked',
    issueCount: readiness.status === 'ready' ? 0 : Math.max(1, readiness.issueCount),
    idempotencyKey,
  }
}

function checkpointResumeCheckpointRestoreRuntimeDryRunProjection(
  plan: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus']
    issueCount: number
    idempotencyKey: string | null
  },
  projectEvents: ProjectEventRow[],
): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDryRunStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  const duplicateEvent = plan.idempotencyKey
    ? projectEvents.find((event) => event.idempotencyKey === checkpointRestoreRuntimeResumeEventIdempotencyKey(plan.idempotencyKey!)) ?? null
    : null
  const issueCount = [
    plan.status === 'ready' && plan.issueCount === 0 ? null : 'runtime-execution-plan',
    plan.idempotencyKey ? null : 'idempotency-key',
    duplicateEvent ? 'duplicate-event' : null,
  ].filter(Boolean).length

  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    idempotencyKey: issueCount === 0 ? plan.idempotencyKey : null,
  }
}

function checkpointResumeCheckpointRestoreRuntimeMutationProjection(
  dryRun: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDryRunStatus']
    issueCount: number
    idempotencyKey: string | null
  },
  plan: {
    idempotencyKey: string | null
  },
  projectEvents: ProjectEventRow[],
): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeMutationStatus']
  issueCount: number
  auditEventId: string | null
} {
  const idempotencyKey = plan.idempotencyKey ?? dryRun.idempotencyKey
  const event = idempotencyKey
    ? projectEvents.find((entry) => entry.idempotencyKey === checkpointRestoreRuntimeResumeEventIdempotencyKey(idempotencyKey)) ?? null
    : null
  if (event) {
    return { status: 'executed', issueCount: 0, auditEventId: event.id }
  }
  return {
    status: dryRun.status === 'ready' && dryRun.issueCount === 0 ? 'ready' : 'blocked',
    issueCount: dryRun.status === 'ready' ? 0 : Math.max(1, dryRun.issueCount),
    auditEventId: null,
  }
}

function checkpointResumeCheckpointRestoreRuntimePostMutationVerifyProjection(input: {
  projectEvents: ProjectEventRow[]
  projectOutbox: ProjectEventOutboxRow[]
  runtimeExecutionPlanIdempotencyKey: string | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeMutationStatus']
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus']
  issueCount: number
  auditEventId: string | null
} {
  const auditEvent = input.runtimeExecutionPlanIdempotencyKey
    ? input.projectEvents.find((event) => event.idempotencyKey === checkpointRestoreRuntimeResumeEventIdempotencyKey(input.runtimeExecutionPlanIdempotencyKey!)) ?? null
    : null
  const outbox = auditEvent
    ? input.projectOutbox.find((entry) => entry.eventId === auditEvent.id) ?? null
    : null
  const payloadComplete = Boolean(
    stringPayload(auditEvent?.payload, 'runtimeDryRunId')
    && stringPayload(auditEvent?.payload, 'runtimeExecutionPlanId')
    && stringPayload(auditEvent?.payload, 'checkpointRestoreDecisionId')
    && stringPayload(auditEvent?.payload, 'resumeApprovalId')
    && stringPayload(auditEvent?.payload, 'checkpointId')
    && stringPayload(auditEvent?.payload, 'idempotencyKey'),
  )
  const issueCount = [
    auditEvent ? null : 'audit',
    auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT ? null : 'event-type',
    outbox ? null : 'outbox',
    payloadComplete ? null : 'payload',
    input.graphProjectionStatus === 'executed' ? null : 'graph',
  ].filter(Boolean).length

  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: auditEvent?.id ?? null,
  }
}

function buildCheckpointResumeRestorePostMutationVerification(input: {
  projectId: string
  restoreDecision: ProjectRecoveryDecisionRow | null
  sourceDecision: ProjectRecoveryDecisionRow | null
  auditEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeRestoreMutationStatus'] | null
}): CheckpointResumeRestorePostMutationVerification {
  const restoreDecisionId = input.restoreDecision?.id ?? null
  const sourceDecisionId = stringPayload(input.restoreDecision?.payload, 'sourceRecoveryDecisionId')
    ?? input.sourceDecision?.id
    ?? null
  const resumeApprovalId = stringPayload(input.restoreDecision?.payload, 'resumeApprovalId')
    ?? stringPayload(input.sourceDecision?.payload, 'resumeApprovalId')
  const checkpointId = input.restoreDecision?.checkpointId ?? input.sourceDecision?.checkpointId ?? null
  const idempotencyKey = stringPayload(input.restoreDecision?.payload, 'restoreIdempotencyKey')
  const restoreMutationDryRunId = stringPayload(input.restoreDecision?.payload, 'restoreMutationDryRunId')
  const restoreExecutionPlanId = stringPayload(input.restoreDecision?.payload, 'restoreExecutionPlanId')
  const checks: CheckpointResumeRestorePostMutationVerification['checks'] = [
    {
      id: 'restore-intent-decision-present',
      status: input.restoreDecision ? 'pass' : 'fail',
      detail: input.restoreDecision
        ? `Restore intent recovery decision ${input.restoreDecision.id} exists.`
        : 'Restore intent recovery decision is required.',
      evidenceId: input.restoreDecision?.id ?? null,
    },
    {
      id: 'source-resume-decision-present',
      status: input.sourceDecision && isCheckpointResumeMutationDecision(input.sourceDecision) ? 'pass' : 'fail',
      detail: input.sourceDecision
        ? `Source checkpoint_resume decision ${input.sourceDecision.id} exists.`
        : 'Source checkpoint resume decision is required.',
      evidenceId: input.sourceDecision?.id ?? sourceDecisionId,
    },
    {
      id: 'restore-audit-event-present',
      status: input.auditEvent ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Restore audit event ${input.auditEvent.id} exists.`
        : 'Restore intent audit event is required.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'restore-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Restore audit event outbox ${input.outbox.id} exists.`
        : 'Restore audit event outbox row is required.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports restore mutation executed.'
        : `Graph projection is ${input.graphProjectionStatus ?? 'missing'}, not executed.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'runtime-still-gated',
      status: 'pass',
      detail: 'Restore verification does not apply checkpoints, mutate runner state, dispatch AgentRunner, or invoke LangGraph.',
      evidenceId: null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeRestorePostMutationVerificationSchema.parse({
    id: `crrpv_${restoreDecisionId ?? resumeApprovalId ?? input.projectId}`,
    projectId: input.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    restoreRecoveryDecisionId: restoreDecisionId,
    sourceRecoveryDecisionId: sourceDecisionId,
    resumeApprovalId,
    checkpointId,
    restoreMutationDryRunId,
    restoreExecutionPlanId,
    idempotencyKey,
    auditEventId: input.auditEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
    executionPolicy: 'restore_post_mutation_verify_only_no_runtime_restore',
    evidence: [
      ...(input.restoreDecision ? [{ kind: 'checkpoint' as const, id: input.restoreDecision.id, label: 'restore intent decision' }] : []),
      ...(input.sourceDecision ? [{ kind: 'checkpoint' as const, id: input.sourceDecision.id, label: 'source checkpoint_resume decision' }] : []),
      ...(input.auditEvent ? [{ kind: 'handoff' as const, id: input.auditEvent.id, label: CHECKPOINT_RESUME_RESTORE_INTENT_RECORDED_EVENT }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreAdapterGate(input: {
  verification: CheckpointResumeRestorePostMutationVerification
  checkpoint: ProjectCheckpointRow | null
}): CheckpointResumeCheckpointRestoreAdapterGate {
  const checkpointProjectVersion = readSnapshotNumber(input.checkpoint?.snapshot, 'projectVersion')
  const latestEventOrdinal = readSnapshotNumber(input.checkpoint?.snapshot, 'latestEventOrdinal')
  const projectStatus = readSnapshotString(input.checkpoint?.snapshot, 'projectStatus')
  const restoredProjection = {
    projectStatus,
    projectVersion: checkpointProjectVersion,
    latestEventOrdinal,
    taskCounts: readSnapshotRecord(input.checkpoint?.snapshot, 'taskCounts'),
    pendingApprovalIds: readSnapshotStringArray(input.checkpoint?.snapshot, 'pendingApprovalIds'),
    failedTaskIds: readSnapshotStringArray(input.checkpoint?.snapshot, 'failedTaskIds'),
    expiredLeaseTaskIds: readSnapshotStringArray(input.checkpoint?.snapshot, 'expiredLeaseTaskIds'),
  }
  const checks: CheckpointResumeCheckpointRestoreAdapterGate['checks'] = [
    {
      id: 'restore-post-mutation-verification-ready',
      status: input.verification.status === 'ready' && input.verification.issueCount === 0 ? 'pass' : 'fail',
      detail: input.verification.status === 'ready' && input.verification.issueCount === 0
        ? `Restore post-mutation verification ${input.verification.id} is ready.`
        : `Restore post-mutation verification ${input.verification.id} is ${input.verification.status} with ${input.verification.issueCount} issues.`,
      evidenceId: input.verification.id,
    },
    {
      id: 'checkpoint-snapshot-readable',
      status: input.checkpoint && checkpointProjectVersion !== null ? 'pass' : 'fail',
      detail: input.checkpoint
        ? `Checkpoint ${input.checkpoint.id} snapshot is ${checkpointProjectVersion !== null ? 'readable' : 'missing projectVersion'}.`
        : 'Checkpoint snapshot is required before checkpoint restore adapter gating.',
      evidenceId: input.checkpoint?.id ?? input.verification.checkpointId,
    },
    {
      id: 'restore-intent-audit-present',
      status: input.verification.auditEventId && input.verification.outboxId ? 'pass' : 'fail',
      detail: input.verification.auditEventId && input.verification.outboxId
        ? `Restore intent audit ${input.verification.auditEventId} and outbox ${input.verification.outboxId} are present.`
        : 'Restore intent audit event and outbox must be verified before adapter gating.',
      evidenceId: input.verification.auditEventId ?? input.verification.outboxId,
    },
    {
      id: 'restored-projection-derivable',
      status: checkpointProjectVersion !== null && latestEventOrdinal !== null ? 'pass' : 'fail',
      detail: checkpointProjectVersion !== null && latestEventOrdinal !== null
        ? `Restored projection can be derived from project version ${checkpointProjectVersion} and event cursor ${latestEventOrdinal}.`
        : 'Checkpoint snapshot must include projectVersion and latestEventOrdinal.',
      evidenceId: input.checkpoint?.id ?? input.verification.checkpointId,
    },
    {
      id: 'runner-dispatch-still-forbidden',
      status: input.verification.forbiddenRuntimeActions.includes('agentrunner_dispatch') ? 'pass' : 'fail',
      detail: input.verification.forbiddenRuntimeActions.includes('agentrunner_dispatch')
        ? 'AgentRunner dispatch remains forbidden by this gate.'
        : 'AgentRunner dispatch must remain forbidden.',
      evidenceId: null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: input.verification.forbiddenRuntimeActions.includes('langgraph_adapter') ? 'pass' : 'fail',
      detail: input.verification.forbiddenRuntimeActions.includes('langgraph_adapter')
        ? 'LangGraph adapter execution remains forbidden by this gate.'
        : 'LangGraph adapter execution must remain forbidden.',
      evidenceId: null,
    },
    {
      id: 'queue-mutation-still-forbidden',
      status: input.verification.forbiddenRuntimeActions.includes('queue_mutation') ? 'pass' : 'fail',
      detail: input.verification.forbiddenRuntimeActions.includes('queue_mutation')
        ? 'Queue mutation remains forbidden by this gate.'
        : 'Queue mutation must remain forbidden.',
      evidenceId: null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreAdapterGateSchema.parse({
    id: `crcra_${input.verification.restoreRecoveryDecisionId ?? input.verification.resumeApprovalId ?? input.verification.projectId}`,
    projectId: input.verification.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    restoreVerificationId: input.verification.id,
    restoreVerificationStatus: input.verification.status,
    restoreRecoveryDecisionId: input.verification.restoreRecoveryDecisionId,
    sourceRecoveryDecisionId: input.verification.sourceRecoveryDecisionId,
    resumeApprovalId: input.verification.resumeApprovalId,
    checkpointId: input.checkpoint?.id ?? input.verification.checkpointId,
    checkpointSnapshotAvailable: Boolean(input.checkpoint && checkpointProjectVersion !== null),
    auditEventId: input.verification.auditEventId,
    outboxId: input.verification.outboxId,
    restoredProjection,
    adapterSteps: [
      'verify_restore_post_mutation_evidence',
      'read_checkpoint_snapshot',
      'derive_restored_project_projection',
      'compare_current_runtime_guards',
      'emit_checkpoint_restore_adapter_gate',
    ],
    checks,
    forbiddenRuntimeActions: checkpointRestoreForbiddenRuntimeActions(),
    executionPolicy: 'checkpoint_restore_adapter_gate_only_no_runner_dispatch',
    evidence: [
      ...input.verification.evidence,
      ...(input.checkpoint ? [{ kind: 'checkpoint' as const, id: input.checkpoint.id, label: input.checkpoint.label }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestorePostAdapterVerification(input: {
  projectId: string
  decision: ProjectRecoveryDecisionRow | null
  auditEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
}): CheckpointResumeCheckpointRestorePostAdapterVerification {
  const idempotencyKey = stringPayload(input.decision?.payload, 'idempotencyKey')
  const restoredProjection = input.decision ? restoredProjectionFromPayload(input.decision.payload) : null
  const auditProjection = input.auditEvent ? restoredProjectionFromPayload(input.auditEvent.payload) : null
  const auditForbidden = readPayloadStringArray(input.auditEvent?.payload, 'forbiddenRuntimeActions')
  const projectionConsistent = Boolean(
    restoredProjection
    && auditProjection
    && restoredProjection.projectVersion === auditProjection.projectVersion
    && restoredProjection.latestEventOrdinal === auditProjection.latestEventOrdinal,
  )
  const checks: CheckpointResumeCheckpointRestorePostAdapterVerification['checks'] = [
    {
      id: 'checkpoint-restore-decision-present',
      status: input.decision && isCheckpointRestoreAppliedDecision(input.decision) ? 'pass' : 'fail',
      detail: input.decision
        ? `Checkpoint restore applied decision ${input.decision.id} exists.`
        : 'Checkpoint restore applied decision is required.',
      evidenceId: input.decision?.id ?? null,
    },
    {
      id: 'checkpoint-restore-audit-event-present',
      status: input.auditEvent?.type === CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Checkpoint restore audit event ${input.auditEvent.id} exists.`
        : `Audit event ${CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT} is required.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'checkpoint-restore-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Project replay outbox ${input.outbox.id} exists for restore audit event ${input.outbox.eventId}.`
        : 'Project replay outbox is required for checkpoint restore audit evidence.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'restored-projection-present',
      status: restoredProjection && restoredProjection.projectVersion !== null && restoredProjection.latestEventOrdinal !== null ? 'pass' : 'fail',
      detail: restoredProjection
        ? `Restored projection has project version ${restoredProjection.projectVersion ?? 'missing'} and cursor ${restoredProjection.latestEventOrdinal ?? 'missing'}.`
        : 'Restored projection is required.',
      evidenceId: input.decision?.id ?? null,
    },
    {
      id: 'restored-projection-consistent',
      status: projectionConsistent ? 'pass' : 'fail',
      detail: projectionConsistent
        ? 'Restore decision and audit event carry the same restored projection version and cursor.'
        : 'Restore decision and audit event restored projections must match.',
      evidenceId: input.auditEvent?.id ?? input.decision?.id ?? null,
    },
    {
      id: 'runner-dispatch-still-forbidden',
      status: auditForbidden.includes('agentrunner_dispatch') ? 'pass' : 'fail',
      detail: auditForbidden.includes('agentrunner_dispatch')
        ? 'AgentRunner dispatch remains forbidden after checkpoint restore adapter execution.'
        : 'AgentRunner dispatch must remain forbidden after checkpoint restore adapter execution.',
      evidenceId: null,
    },
    {
      id: 'queue-task-lease-still-forbidden',
      status: ['queue_mutation', 'task_mutation', 'lease_release'].every((action) => auditForbidden.includes(action)) ? 'pass' : 'fail',
      detail: ['queue_mutation', 'task_mutation', 'lease_release'].every((action) => auditForbidden.includes(action))
        ? 'Queue, task, and lease mutations remain forbidden.'
        : 'Queue, task, and lease mutations must remain forbidden.',
      evidenceId: null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: auditForbidden.includes('langgraph_adapter') ? 'pass' : 'fail',
      detail: auditForbidden.includes('langgraph_adapter')
        ? 'LangGraph adapter execution remains forbidden.'
        : 'LangGraph adapter execution must remain forbidden.',
      evidenceId: null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestorePostAdapterVerificationSchema.parse({
    id: `crcpv_${input.decision?.id ?? input.projectId}`,
    projectId: input.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    checkpointRestoreDecisionId: input.decision?.id ?? null,
    restoreVerificationId: stringPayload(input.decision?.payload, 'restoreVerificationId'),
    restoreRecoveryDecisionId: stringPayload(input.decision?.payload, 'restoreRecoveryDecisionId'),
    sourceRecoveryDecisionId: stringPayload(input.decision?.payload, 'sourceRecoveryDecisionId'),
    resumeApprovalId: stringPayload(input.decision?.payload, 'resumeApprovalId'),
    checkpointId: input.decision?.checkpointId ?? stringPayload(input.decision?.payload, 'checkpointId'),
    auditEventId: input.auditEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    idempotencyKey,
    restoredProjection,
    checks,
    forbiddenRuntimeActions: auditForbidden,
    executionPolicy: 'checkpoint_restore_post_adapter_verify_only_no_runner_dispatch',
    evidence: [
      ...(input.decision ? [{ kind: 'checkpoint' as const, id: input.decision.id, label: 'checkpoint restore applied decision' }] : []),
      ...(input.auditEvent ? [{ kind: 'handoff' as const, id: input.auditEvent.id, label: CHECKPOINT_RESUME_CHECKPOINT_RESTORE_APPLIED_EVENT }] : []),
      ...(input.outbox ? [{ kind: 'event' as const, id: input.outbox.id, label: 'project replay outbox' }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeReadiness(input: {
  projectId: string
  verification: CheckpointResumeCheckpointRestorePostAdapterVerification
  resumeApproval: ProjectApprovalRow | null
  tasks: ProjectTaskRow[]
  workerLeases: WorkerLeaseRow[]
}): CheckpointResumeCheckpointRestoreRuntimeResumeReadiness {
  const activeTaskLeaseIds = activeRunnerLeaseTaskIds(input.tasks, Date.now())
  const activeWorkerLeaseIds = activeWorkerLeaseIdsForProject(input.workerLeases, Date.now())
  const restoredProjection = input.verification.restoredProjection
  const forbidden = input.verification.forbiddenRuntimeActions
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeReadiness['checks'] = [
    {
      id: 'post-adapter-verification-ready',
      status: input.verification.status === 'ready' && input.verification.issueCount === 0 ? 'pass' : 'fail',
      detail: input.verification.status === 'ready' && input.verification.issueCount === 0
        ? `Post-adapter verification ${input.verification.id} is ready.`
        : `Post-adapter verification ${input.verification.id} is ${input.verification.status} with ${input.verification.issueCount} issues.`,
      evidenceId: input.verification.id,
    },
    {
      id: 'restored-projection-version-present',
      status: restoredProjection?.projectVersion !== null && restoredProjection?.projectVersion !== undefined ? 'pass' : 'fail',
      detail: restoredProjection?.projectVersion !== null && restoredProjection?.projectVersion !== undefined
        ? `Restored project version ${restoredProjection.projectVersion} is available.`
        : 'Restored project version is required before runtime resume readiness.',
      evidenceId: input.verification.checkpointRestoreDecisionId,
    },
    {
      id: 'restored-projection-cursor-present',
      status: restoredProjection?.latestEventOrdinal !== null && restoredProjection?.latestEventOrdinal !== undefined ? 'pass' : 'fail',
      detail: restoredProjection?.latestEventOrdinal !== null && restoredProjection?.latestEventOrdinal !== undefined
        ? `Restored event cursor ${restoredProjection.latestEventOrdinal} is available.`
        : 'Restored event cursor is required before runtime resume readiness.',
      evidenceId: input.verification.checkpointRestoreDecisionId,
    },
    {
      id: 'resume-approval-executed',
      status: input.resumeApproval?.status === 'EXECUTED' ? 'pass' : 'fail',
      detail: input.resumeApproval
        ? `Resume approval ${input.resumeApproval.id} is ${input.resumeApproval.status}.`
        : 'Resume approval must exist and be EXECUTED before runtime resume readiness.',
      evidenceId: input.resumeApproval?.id ?? input.verification.resumeApprovalId,
    },
    {
      id: 'no-active-task-leases',
      status: activeTaskLeaseIds.length === 0 ? 'pass' : 'fail',
      detail: activeTaskLeaseIds.length === 0
        ? 'No active task leases are present for this project.'
        : `Active task leases block runtime resume readiness: ${activeTaskLeaseIds.join(', ')}.`,
      evidenceId: activeTaskLeaseIds[0] ?? null,
    },
    {
      id: 'no-active-worker-leases',
      status: activeWorkerLeaseIds.length === 0 ? 'pass' : 'fail',
      detail: activeWorkerLeaseIds.length === 0
        ? 'No active worker leases are present for this project.'
        : `Active worker leases block runtime resume readiness: ${activeWorkerLeaseIds.join(', ')}.`,
      evidenceId: activeWorkerLeaseIds[0] ?? null,
    },
    {
      id: 'runner-dispatch-still-forbidden',
      status: forbidden.includes('agentrunner_dispatch') ? 'pass' : 'fail',
      detail: forbidden.includes('agentrunner_dispatch')
        ? 'AgentRunner dispatch remains forbidden in runtime resume readiness.'
        : 'AgentRunner dispatch must remain forbidden in runtime resume readiness.',
      evidenceId: input.verification.auditEventId,
    },
    {
      id: 'langgraph-still-forbidden',
      status: forbidden.includes('langgraph_adapter') ? 'pass' : 'fail',
      detail: forbidden.includes('langgraph_adapter')
        ? 'LangGraph adapter execution remains forbidden in runtime resume readiness.'
        : 'LangGraph adapter execution must remain forbidden in runtime resume readiness.',
      evidenceId: input.verification.auditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeReadinessSchema.parse({
    id: `crcrr_${input.verification.checkpointRestoreDecisionId ?? input.projectId}`,
    projectId: input.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    postAdapterVerificationId: input.verification.id,
    postAdapterVerificationStatus: input.verification.status,
    postAdapterVerificationIssueCount: input.verification.issueCount,
    checkpointRestoreDecisionId: input.verification.checkpointRestoreDecisionId,
    restoreVerificationId: input.verification.restoreVerificationId,
    restoreRecoveryDecisionId: input.verification.restoreRecoveryDecisionId,
    sourceRecoveryDecisionId: input.verification.sourceRecoveryDecisionId,
    resumeApprovalId: input.verification.resumeApprovalId,
    resumeApprovalStatus: input.resumeApproval?.status ?? null,
    checkpointId: input.verification.checkpointId,
    auditEventId: input.verification.auditEventId,
    outboxId: input.verification.outboxId,
    idempotencyKey: input.verification.idempotencyKey,
    restoredProjection,
    activeTaskLeaseIds,
    activeWorkerLeaseIds,
    checks,
    readinessSteps: [
      'verify_post_adapter_evidence',
      'confirm_restored_projection_cursor',
      'confirm_resume_approval_executed',
      'confirm_runner_idle',
      'confirm_runtime_still_gated',
      'emit_runtime_resume_readiness',
    ],
    forbiddenRuntimeActions: forbidden,
    executionPolicy: 'checkpoint_restore_runtime_resume_readiness_only_no_runner_dispatch',
    evidence: input.verification.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan(
  readiness: CheckpointResumeCheckpointRestoreRuntimeResumeReadiness,
): CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan {
  const status = readiness.status === 'ready' && readiness.issueCount === 0 ? 'ready' : 'blocked'
  const idempotencyKey = status === 'ready' && readiness.checkpointId && readiness.checkpointRestoreDecisionId && readiness.resumeApprovalId
    ? checkpointRestoreRuntimeResumeIdempotencyKey({
        projectId: readiness.projectId,
        checkpointId: readiness.checkpointId,
        checkpointRestoreDecisionId: readiness.checkpointRestoreDecisionId,
        resumeApprovalId: readiness.resumeApprovalId,
      })
    : null
  const writeOrder: CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan['writeOrder'] = [
    'verify_runtime_resume_readiness',
    'capture_runtime_resume_preflight',
    'bind_restored_projection_cursor',
    'prepare_runner_resume_request',
    'append_runtime_resume_audit_evidence',
    'verify_runtime_resume_plan',
  ]
  const rollbackPrerequisites = [
    'A fresh runtime preflight snapshot must be captured immediately before any future runner resume mutation.',
    'The runtime resume mutation must be idempotent by project, checkpoint, checkpoint restore decision, and resume approval.',
    'Any future AgentRunner dispatch must remain behind a separate approval and dry-run gate.',
  ]
  const humanConfirmationPoints = [
    'Operator must review restored projection version and event cursor before any runtime resume mutation.',
    'Operator must confirm task and worker leases are still idle at execution time.',
    'Operator must approve any later AgentRunner dispatch in a separate gate.',
  ]
  const touchedDomains: CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan['touchedDomains'] = [
    {
      id: 'restored_projection',
      mode: 'read',
      detail: readiness.restoredProjection
        ? `Plan reads restored projection version ${readiness.restoredProjection.projectVersion ?? 'missing'} and cursor ${readiness.restoredProjection.latestEventOrdinal ?? 'missing'}.`
        : 'Restored projection is unavailable.',
      expectedWrites: 0,
    },
    {
      id: 'runner_dispatch',
      mode: 'unchanged',
      detail: 'AgentRunner dispatch remains out of scope for this execution plan gate.',
      expectedWrites: 0,
    },
    {
      id: 'runner_queue',
      mode: 'unchanged',
      detail: 'Runner queues remain unchanged; a future mutation gate must explicitly model enqueue semantics.',
      expectedWrites: 0,
    },
    {
      id: 'task_lease',
      mode: 'unchanged',
      detail: 'Task and worker leases remain unchanged by this plan.',
      expectedWrites: 0,
    },
    {
      id: 'langgraph_adapter',
      mode: 'unchanged',
      detail: 'LangGraph adapter execution remains forbidden by this plan.',
      expectedWrites: 0,
    },
    {
      id: 'audit_evidence',
      mode: status === 'ready' ? 'future_write' : 'read',
      detail: 'A later mutation gate would append runtime resume audit evidence after final approval.',
      expectedWrites: status === 'ready' ? 1 : 0,
    },
  ]
  const validationChecks: CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan['validationChecks'] = [
    {
      id: 'runtime-readiness-ready',
      status: status === 'ready' ? 'pass' : 'fail',
      detail: status === 'ready'
        ? `Runtime resume readiness ${readiness.id} is ready.`
        : `Runtime resume readiness ${readiness.id} is ${readiness.status} with ${readiness.issueCount} issues.`,
      evidenceId: readiness.id,
    },
    {
      id: 'idempotency-key-derivable',
      status: idempotencyKey ? 'pass' : 'fail',
      detail: idempotencyKey
        ? `Runtime resume idempotency key ${idempotencyKey} is derivable.`
        : 'Runtime resume execution plan requires a deterministic idempotency key.',
      evidenceId: idempotencyKey,
    },
    {
      id: 'restored-projection-available',
      status: readiness.restoredProjection ? 'pass' : 'fail',
      detail: readiness.restoredProjection
        ? 'Restored projection is available for future runtime resume planning.'
        : 'Restored projection is required for future runtime resume planning.',
      evidenceId: readiness.checkpointRestoreDecisionId,
    },
    {
      id: 'write-order-present',
      status: writeOrder.length > 0 ? 'pass' : 'fail',
      detail: 'Runtime resume write order is explicitly modeled.',
      evidenceId: null,
    },
    {
      id: 'rollback-prerequisites-present',
      status: rollbackPrerequisites.length > 0 ? 'pass' : 'fail',
      detail: 'Rollback prerequisites are present.',
      evidenceId: null,
    },
    {
      id: 'human-confirmation-present',
      status: humanConfirmationPoints.length > 0 ? 'pass' : 'fail',
      detail: 'Human confirmation points are present.',
      evidenceId: readiness.resumeApprovalId,
    },
    {
      id: 'runner-dispatch-still-gated',
      status: readiness.forbiddenRuntimeActions.includes('agentrunner_dispatch') ? 'pass' : 'fail',
      detail: readiness.forbiddenRuntimeActions.includes('agentrunner_dispatch')
        ? 'AgentRunner dispatch remains gated after runtime readiness.'
        : 'AgentRunner dispatch must remain gated after runtime readiness.',
      evidenceId: readiness.auditEventId,
    },
    {
      id: 'langgraph-still-gated',
      status: readiness.forbiddenRuntimeActions.includes('langgraph_adapter') ? 'pass' : 'fail',
      detail: readiness.forbiddenRuntimeActions.includes('langgraph_adapter')
        ? 'LangGraph adapter execution remains gated after runtime readiness.'
        : 'LangGraph adapter execution must remain gated after runtime readiness.',
      evidenceId: readiness.auditEventId,
    },
  ]
  const failedChecks = validationChecks.filter((check) => check.status === 'fail').map((check) => check.detail)
  const blockedReasons = status === 'ready'
    ? failedChecks
    : [
        `Runtime resume readiness ${readiness.id} is ${readiness.status} with ${readiness.issueCount} issues.`,
        ...readiness.blockedReasons,
        ...failedChecks,
      ]

  return CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlanSchema.parse({
    id: `crcrep_${readiness.checkpointRestoreDecisionId ?? readiness.projectId}`,
    projectId: readiness.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    runtimeReadinessId: readiness.id,
    runtimeReadinessStatus: readiness.status,
    runtimeReadinessIssueCount: readiness.issueCount,
    checkpointRestoreDecisionId: readiness.checkpointRestoreDecisionId,
    restoreVerificationId: readiness.restoreVerificationId,
    restoreRecoveryDecisionId: readiness.restoreRecoveryDecisionId,
    sourceRecoveryDecisionId: readiness.sourceRecoveryDecisionId,
    resumeApprovalId: readiness.resumeApprovalId,
    resumeApprovalStatus: readiness.resumeApprovalStatus,
    checkpointId: readiness.checkpointId,
    auditEventId: readiness.auditEventId,
    outboxId: readiness.outboxId,
    idempotencyKey,
    restoredProjection: readiness.restoredProjection,
    touchedDomains,
    writeOrder,
    rollbackPrerequisites,
    humanConfirmationPoints,
    validationChecks,
    forbiddenRuntimeActions: readiness.forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_resume_execution_plan_only_no_runner_dispatch',
    evidence: readiness.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeDryRun(input: {
  plan: CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan
  duplicateEvent: ProjectEventRow | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeDryRun {
  const planReady = input.plan.status === 'ready' && input.plan.issueCount === 0
  const expectedWrites: CheckpointResumeCheckpointRestoreRuntimeResumeDryRun['expectedWrites'] = [
    {
      domain: 'runtime_resume_audit_event',
      count: planReady ? 1 : 0,
      detail: planReady
        ? `Would append ${CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT} audit evidence in a future mutation gate.`
        : 'Runtime resume audit event write remains blocked until execution plan is ready.',
    },
    {
      domain: 'runtime_resume_outbox',
      count: planReady ? 1 : 0,
      detail: planReady
        ? 'Would enqueue one project replay outbox row for future runtime resume audit evidence.'
        : 'Runtime resume outbox write remains blocked until execution plan is ready.',
    },
    {
      domain: 'runner_dispatch',
      count: 0,
      detail: 'Dry-run does not dispatch AgentRunner.',
    },
    {
      domain: 'runner_queue',
      count: 0,
      detail: 'Dry-run does not enqueue runner work.',
    },
    {
      domain: 'task_lease',
      count: 0,
      detail: 'Dry-run does not mutate task or worker leases.',
    },
    {
      domain: 'langgraph_adapter',
      count: 0,
      detail: 'Dry-run does not invoke LangGraph adapter execution.',
    },
  ]
  const expectedWritesBounded = expectedWrites.every((entry) => (
    entry.domain === 'runtime_resume_audit_event' || entry.domain === 'runtime_resume_outbox'
      ? entry.count <= 1
      : entry.count === 0
  ))
  const runnerDispatchForbidden = input.plan.forbiddenRuntimeActions.includes('agentrunner_dispatch')
  const langGraphForbidden = input.plan.forbiddenRuntimeActions.includes('langgraph_adapter')
  const simulationChecks: CheckpointResumeCheckpointRestoreRuntimeResumeDryRun['simulationChecks'] = [
    {
      id: 'runtime-execution-plan-ready',
      status: planReady ? 'pass' : 'fail',
      detail: planReady
        ? `Runtime resume execution plan ${input.plan.id} is ready.`
        : `Runtime resume execution plan ${input.plan.id} is ${input.plan.status} with ${input.plan.issueCount} issues.`,
      evidenceId: input.plan.id,
    },
    {
      id: 'idempotency-key-available',
      status: input.plan.idempotencyKey ? 'pass' : 'fail',
      detail: input.plan.idempotencyKey
        ? `Runtime resume idempotency key ${input.plan.idempotencyKey} is available for dry-run.`
        : 'Runtime resume dry-run requires a deterministic idempotency key.',
      evidenceId: input.plan.idempotencyKey,
    },
    {
      id: 'duplicate-idempotency-absent',
      status: input.duplicateEvent ? 'fail' : 'pass',
      detail: input.duplicateEvent
        ? `Runtime resume idempotency key already appears in event ${input.duplicateEvent.id}.`
        : 'No existing runtime resume event uses this idempotency key.',
      evidenceId: input.duplicateEvent?.id ?? null,
    },
    {
      id: 'expected-writes-bounded',
      status: expectedWritesBounded ? 'pass' : 'fail',
      detail: expectedWritesBounded
        ? 'Expected writes are bounded to future audit/outbox evidence; runtime domains remain unchanged.'
        : 'Expected writes must be bounded to future audit/outbox evidence only.',
      evidenceId: null,
    },
    {
      id: 'runner-dispatch-still-forbidden',
      status: runnerDispatchForbidden ? 'pass' : 'fail',
      detail: runnerDispatchForbidden
        ? 'AgentRunner dispatch remains forbidden during dry-run.'
        : 'AgentRunner dispatch must remain forbidden during dry-run.',
      evidenceId: input.plan.auditEventId,
    },
    {
      id: 'runner-queue-unchanged',
      status: expectedWrites.find((entry) => entry.domain === 'runner_queue')?.count === 0 ? 'pass' : 'fail',
      detail: 'Runner queue expected writes remain zero.',
      evidenceId: null,
    },
    {
      id: 'task-lease-unchanged',
      status: expectedWrites.find((entry) => entry.domain === 'task_lease')?.count === 0 ? 'pass' : 'fail',
      detail: 'Task and worker lease expected writes remain zero.',
      evidenceId: null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden during dry-run.'
        : 'LangGraph adapter execution must remain forbidden during dry-run.',
      evidenceId: input.plan.auditEventId,
    },
  ]
  const failedChecks = simulationChecks.filter((check) => check.status === 'fail').map((check) => check.detail)
  const blockedReasons = input.plan.status === 'ready'
    ? failedChecks
    : [
        `Runtime resume execution plan ${input.plan.id} is ${input.plan.status} with ${input.plan.issueCount} issues.`,
        ...input.plan.blockedReasons,
        ...failedChecks,
      ]

  return CheckpointResumeCheckpointRestoreRuntimeResumeDryRunSchema.parse({
    id: `crcrd_${input.plan.checkpointRestoreDecisionId ?? input.plan.projectId}`,
    projectId: input.plan.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    runtimeExecutionPlanId: input.plan.id,
    runtimeExecutionPlanStatus: input.plan.status,
    runtimeExecutionPlanIssueCount: input.plan.issueCount,
    checkpointRestoreDecisionId: input.plan.checkpointRestoreDecisionId,
    resumeApprovalId: input.plan.resumeApprovalId,
    checkpointId: input.plan.checkpointId,
    idempotencyKey: input.plan.idempotencyKey,
    duplicateEventId: input.duplicateEvent?.id ?? null,
    expectedWrites,
    simulationChecks,
    forbiddenRuntimeActions: input.plan.forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_resume_dry_run_only_no_runner_dispatch',
    evidence: input.plan.evidence,
    generatedAt: Date.now(),
  })
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification(input: {
  projectId: string
  plan: CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan
  auditEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeMutationStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification {
  const runtimeDryRunId = stringPayload(input.auditEvent?.payload, 'runtimeDryRunId')
  const runtimeExecutionPlanId = stringPayload(input.auditEvent?.payload, 'runtimeExecutionPlanId') ?? input.plan.id
  const checkpointRestoreDecisionId = stringPayload(input.auditEvent?.payload, 'checkpointRestoreDecisionId') ?? input.plan.checkpointRestoreDecisionId
  const resumeApprovalId = stringPayload(input.auditEvent?.payload, 'resumeApprovalId') ?? input.plan.resumeApprovalId
  const checkpointId = stringPayload(input.auditEvent?.payload, 'checkpointId') ?? input.plan.checkpointId
  const idempotencyKey = stringPayload(input.auditEvent?.payload, 'idempotencyKey') ?? input.plan.idempotencyKey
  const forbiddenRuntimeActions = readPayloadStringArray(input.auditEvent?.payload, 'forbiddenRuntimeActions')
  const runnerDispatchForbidden = forbiddenRuntimeActions.includes('agentrunner_dispatch')
  const queueTaskLeaseForbidden = ['queue_mutation', 'task_mutation', 'lease_release'].every((action) => forbiddenRuntimeActions.includes(action))
  const langGraphForbidden = forbiddenRuntimeActions.includes('langgraph_adapter')
  const payloadComplete = Boolean(
    runtimeDryRunId
    && runtimeExecutionPlanId
    && checkpointRestoreDecisionId
    && resumeApprovalId
    && checkpointId
    && idempotencyKey
  )
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification['checks'] = [
    {
      id: 'runtime-planned-audit-event-present',
      status: input.auditEvent ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Runtime resume planned audit event ${input.auditEvent.id} exists.`
        : 'Runtime resume planned audit event is required.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'runtime-planned-audit-event-type-valid',
      status: input.auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT ? 'pass' : 'fail',
      detail: input.auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT
        ? `Audit event type is ${CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT}.`
        : `Audit event ${CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT} is required.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'runtime-planned-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Runtime resume planned outbox ${input.outbox.id} exists.`
        : 'Runtime resume planned replay outbox evidence is required.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'runtime-planned-payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Runtime resume planned payload includes dry-run, execution plan, checkpoint restore decision, approval, checkpoint, and idempotency key.'
        : 'Runtime resume planned payload is missing required fields.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports runtime resume planned evidence executed.'
        : `Graph projection is ${input.graphProjectionStatus}, not executed.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'runner-dispatch-still-forbidden',
      status: runnerDispatchForbidden ? 'pass' : 'fail',
      detail: runnerDispatchForbidden
        ? 'AgentRunner dispatch remains forbidden after runtime resume planned evidence.'
        : 'AgentRunner dispatch must remain forbidden after runtime resume planned evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'queue-task-lease-still-forbidden',
      status: queueTaskLeaseForbidden ? 'pass' : 'fail',
      detail: queueTaskLeaseForbidden
        ? 'Queue, task, and lease mutations remain forbidden after runtime resume planned evidence.'
        : 'Queue, task, and lease mutations must remain forbidden after runtime resume planned evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden after runtime resume planned evidence.'
        : 'LangGraph adapter execution must remain forbidden after runtime resume planned evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerificationSchema.parse({
    id: `crcrpv_${checkpointRestoreDecisionId ?? input.plan.projectId}`,
    projectId: input.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    runtimeDryRunId,
    runtimeExecutionPlanId,
    checkpointRestoreDecisionId,
    resumeApprovalId,
    checkpointId,
    idempotencyKey,
    auditEventId: input.auditEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions: forbiddenRuntimeActions.length > 0 ? forbiddenRuntimeActions : checkpointRestoreRuntimeForbiddenRuntimeActions(),
    executionPolicy: 'checkpoint_restore_runtime_resume_post_mutation_verify_only_no_runner_dispatch',
    evidence: [
      ...input.plan.evidence,
      ...(input.auditEvent ? [{ kind: 'handoff' as const, id: input.auditEvent.id, label: CHECKPOINT_RESTORE_RUNTIME_RESUME_PLANNED_EVENT }] : []),
    ],
    generatedAt: Date.now(),
  })
}

function checkpointResumeCheckpointRestoreRuntimeExecutionGateProjection(input: {
  postMutationVerify: { status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus']; issueCount: number; auditEventId: string | null }
}): { status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus']; issueCount: number; auditEventId: string | null } {
  const issueCount = input.postMutationVerify.status === 'ready' ? 0 : Math.max(1, input.postMutationVerify.issueCount)
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: input.postMutationVerify.auditEventId,
  }
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate(
  verification: CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification,
): CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate {
  const runnerDispatchForbidden = verification.forbiddenRuntimeActions.includes('agentrunner_dispatch')
  const queueTaskLeaseForbidden = ['queue_mutation', 'task_mutation', 'lease_release'].every((action) => (
    verification.forbiddenRuntimeActions.includes(action)
  ))
  const langGraphForbidden = verification.forbiddenRuntimeActions.includes('langgraph_adapter')
  const payloadComplete = Boolean(
    verification.runtimeDryRunId
    && verification.runtimeExecutionPlanId
    && verification.checkpointRestoreDecisionId
    && verification.resumeApprovalId
    && verification.checkpointId
    && verification.idempotencyKey
  )
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate['checks'] = [
    {
      id: 'post-mutation-verification-ready',
      status: verification.status === 'ready' ? 'pass' : 'fail',
      detail: verification.status === 'ready'
        ? 'Runtime resume post-mutation verification is ready.'
        : `Runtime resume post-mutation verification is ${verification.status}.`,
      evidenceId: verification.auditEventId,
    },
    {
      id: 'planned-audit-event-present',
      status: verification.auditEventId ? 'pass' : 'fail',
      detail: verification.auditEventId
        ? `Runtime resume planned audit event ${verification.auditEventId} is available for the execution gate.`
        : 'Runtime resume planned audit event is required before the execution gate can open.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'planned-outbox-present',
      status: verification.outboxId ? 'pass' : 'fail',
      detail: verification.outboxId
        ? `Runtime resume planned outbox ${verification.outboxId} is available for the execution gate.`
        : 'Runtime resume planned replay outbox is required before the execution gate can open.',
      evidenceId: verification.outboxId,
    },
    {
      id: 'payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Runtime resume execution gate has dry-run, plan, restore decision, approval, checkpoint, and idempotency evidence.'
        : 'Runtime resume execution gate is missing required planned payload fields.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'runner-dispatch-still-forbidden',
      status: runnerDispatchForbidden ? 'pass' : 'fail',
      detail: runnerDispatchForbidden
        ? 'AgentRunner dispatch remains forbidden at the execution gate boundary.'
        : 'AgentRunner dispatch must remain forbidden at the execution gate boundary.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'queue-task-lease-still-forbidden',
      status: queueTaskLeaseForbidden ? 'pass' : 'fail',
      detail: queueTaskLeaseForbidden
        ? 'Queue, task, and lease mutations remain forbidden at the execution gate boundary.'
        : 'Queue, task, and lease mutations must remain forbidden at the execution gate boundary.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden at the execution gate boundary.'
        : 'LangGraph adapter execution must remain forbidden at the execution gate boundary.',
      evidenceId: verification.auditEventId,
    },
    {
      id: 'manual-runtime-resume-required',
      status: verification.status === 'ready' ? 'pass' : 'fail',
      detail: verification.status === 'ready'
        ? 'Execution gate is ready only for a future manual runtime resume boundary; this service still performs no runner dispatch.'
        : 'Manual runtime resume boundary remains closed until verification is ready.',
      evidenceId: verification.auditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGateSchema.parse({
    id: `crcreg_${verification.checkpointRestoreDecisionId ?? verification.projectId}`,
    projectId: verification.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    postMutationVerificationStatus: verification.status,
    postMutationVerificationIssueCount: verification.issueCount,
    runtimeDryRunId: verification.runtimeDryRunId,
    runtimeExecutionPlanId: verification.runtimeExecutionPlanId,
    checkpointRestoreDecisionId: verification.checkpointRestoreDecisionId,
    resumeApprovalId: verification.resumeApprovalId,
    checkpointId: verification.checkpointId,
    idempotencyKey: verification.idempotencyKey,
    auditEventId: verification.auditEventId,
    outboxId: verification.outboxId,
    checks,
    allowedRuntimeAction: 'manual_runtime_resume_gate_ready',
    forbiddenRuntimeActions: verification.forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_resume_execution_gate_only_no_runner_dispatch',
    evidence: verification.evidence,
    generatedAt: Date.now(),
  })
}

function checkpointResumeCheckpointRestoreRuntimeDispatchDryRunProjection(input: {
  executionGate: { status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus']; issueCount: number }
  runtimeIdempotencyKey: string | null
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  const dispatchIdempotencyKey = input.runtimeIdempotencyKey
    ? checkpointRestoreRuntimeResumeDispatchIdempotencyKey(input.runtimeIdempotencyKey)
    : null
  const duplicateEvent = dispatchIdempotencyKey
    ? input.projectEvents.find((event) => event.idempotencyKey === dispatchIdempotencyKey) ?? null
    : null
  let issueCount = input.executionGate.status === 'ready' ? 0 : Math.max(1, input.executionGate.issueCount)
  if (!dispatchIdempotencyKey) issueCount += 1
  if (duplicateEvent) issueCount += 1
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    idempotencyKey: dispatchIdempotencyKey,
  }
}

function checkpointResumeCheckpointRestoreRuntimeDispatchApprovalProjection(input: {
  dryRun: { status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus']; idempotencyKey: string | null }
  approvals: ProjectApprovalRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus']
  approvalId: string | null
} {
  const approval = latestCheckpointRestoreRuntimeDispatchApprovalForIdempotencyKey(
    input.approvals,
    input.dryRun.idempotencyKey,
  )
  if (approval?.approvalStatus === 'APPROVED' || approval?.approvalStatus === 'EXECUTED') {
    return { status: 'approved', approvalId: approval.approvalId }
  }
  if (approval?.approvalStatus === 'REQUESTED') {
    return { status: 'requested', approvalId: approval.approvalId }
  }
  return {
    status: input.dryRun.status === 'ready' ? 'none' : 'blocked',
    approvalId: approval?.approvalId ?? null,
  }
}

function checkpointResumeCheckpointRestoreRuntimeDispatchMutationProjection(input: {
  dispatchApproval: { status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus']; approvalId: string | null }
  dispatchIdempotencyKey: string | null
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus']
  issueCount: number
  auditEventId: string | null
} {
  const dispatchEvent = input.dispatchIdempotencyKey
    ? input.projectEvents.find((event) => event.idempotencyKey === input.dispatchIdempotencyKey) ?? null
    : null
  if (dispatchEvent) {
    return { status: 'executed', issueCount: 0, auditEventId: dispatchEvent.id }
  }
  if (input.dispatchApproval.status === 'approved') {
    return { status: 'ready', issueCount: 0, auditEventId: null }
  }
  let issueCount = 1
  if (!input.dispatchIdempotencyKey) issueCount += 1
  return { status: 'blocked', issueCount, auditEventId: null }
}

function checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyProjection(input: {
  dispatchMutation: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus']
    issueCount: number
    auditEventId: string | null
  }
  dispatchIdempotencyKey: string | null
  projectEvents: ProjectEventRow[]
  projectOutbox: ProjectEventOutboxRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus']
  issueCount: number
  auditEventId: string | null
} {
  const dispatchEvent = input.dispatchIdempotencyKey
    ? input.projectEvents.find((event) => event.idempotencyKey === input.dispatchIdempotencyKey) ?? null
    : null
  const outbox = dispatchEvent
    ? input.projectOutbox.find((entry) => entry.eventId === dispatchEvent.id) ?? null
    : null
  let issueCount = input.dispatchMutation.status === 'executed' ? 0 : Math.max(1, input.dispatchMutation.issueCount)
  if (!input.dispatchIdempotencyKey) issueCount += 1
  if (!dispatchEvent) issueCount += 1
  if (!outbox) issueCount += 1
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: dispatchEvent?.id ?? null,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateProjection(input: {
  postDispatchVerify: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus']
    issueCount: number
    auditEventId: string | null
  }
  project: ProjectRow
  conversation: ConversationRow | null
  workspace: WorkspaceRow | null
  messages: MessageRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus']
  issueCount: number
  agentId: string | null
  conversationId: string | null
  triggerMessageId: string | null
} {
  const agentId = input.conversation?.agentIds.find((candidate) => Boolean(candidate)) ?? null
  const triggerMessageId = input.messages.find((message) => message.role === 'user')?.id ?? null
  let issueCount = input.postDispatchVerify.status === 'ready' ? 0 : Math.max(1, input.postDispatchVerify.issueCount)
  if (!input.project.primaryConversationId || !input.conversation) issueCount += 1
  if (!input.workspace) issueCount += 1
  if (!triggerMessageId) issueCount += 1
  if (!agentId) issueCount += 1
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    agentId,
    conversationId: input.project.primaryConversationId,
    triggerMessageId,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationProjection(input: {
  projectId: string
  runnerDispatchGate: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus']
    issueCount: number
    agentId: string | null
    conversationId: string | null
    triggerMessageId: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus']
  issueCount: number
  auditEventId: string | null
} {
  const idempotencyKey = checkpointRestoreRuntimeResumeRunnerDispatchProjectionIdempotencyKey(input)
  const event = idempotencyKey
    ? input.projectEvents.find((candidate) => candidate.idempotencyKey === idempotencyKey) ?? null
    : input.projectEvents.find(isCheckpointRestoreRuntimeResumeRunnerDispatchEvent) ?? null
  const lineageEvent = event ?? input.projectEvents.find(isCheckpointRestoreRuntimeResumeRunnerDispatchEvent) ?? null
  if (lineageEvent) {
    return {
      status: 'executed',
      issueCount: 0,
      auditEventId: lineageEvent.id,
    }
  }
  const issueCount = input.runnerDispatchGate.status === 'ready' ? 0 : Math.max(1, input.runnerDispatchGate.issueCount)
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: null,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionProjection(input: {
  runnerDispatchMutation: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus']
    issueCount: number
    auditEventId: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus']
  issueCount: number
  auditEventId: string | null
  runId: string | null
} {
  const event = input.projectEvents.find(isCheckpointRestoreRuntimeResumeRunnerExecutionStartedEvent) ?? null
  if (event) {
    return {
      status: 'executed',
      issueCount: 0,
      auditEventId: event.id,
      runId: stringPayload(event.payload, 'runId'),
    }
  }
  const issueCount = input.runnerDispatchMutation.status === 'executed' ? 0 : Math.max(1, input.runnerDispatchMutation.issueCount)
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: null,
    runId: null,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyProjection(input: {
  runnerDispatchExecution: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus']
    issueCount: number
    auditEventId: string | null
    runId: string | null
  }
  projectOutbox: ProjectEventOutboxRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus']
  issueCount: number
  auditEventId: string | null
  runId: string | null
} {
  const outbox = input.runnerDispatchExecution.auditEventId
    ? input.projectOutbox.find((entry) => entry.eventId === input.runnerDispatchExecution.auditEventId) ?? null
    : null
  let issueCount = input.runnerDispatchExecution.status === 'executed' ? 0 : Math.max(1, input.runnerDispatchExecution.issueCount)
  if (!input.runnerDispatchExecution.auditEventId) issueCount += 1
  if (!input.runnerDispatchExecution.runId) issueCount += 1
  if (!outbox) issueCount += 1
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: input.runnerDispatchExecution.auditEventId,
    runId: input.runnerDispatchExecution.runId,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyProjection(input: {
  postExecutionVerify: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus']
    issueCount: number
    runId: string | null
  }
  agentRuns: AgentRunRow[]
  messages: MessageRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus']
  issueCount: number
  runId: string | null
  runStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunStatus']
  outputMessageCount: number
  outputArtifactCount: number
  recoveryRequired: boolean
} {
  const run = input.postExecutionVerify.runId
    ? input.agentRuns.find((candidate) => candidate.id === input.postExecutionVerify.runId) ?? null
    : null
  const outputMessages = input.postExecutionVerify.runId
    ? input.messages.filter((message) => message.runId === input.postExecutionVerify.runId)
    : []
  const outputMessageCount = outputMessages.filter((message) => message.role === 'agent' && message.status === 'complete').length
  const outputArtifactCount = outputMessages.reduce((sum, message) => sum + countArtifactRefs(message), 0)
  const runStatus = run?.status ?? null
  const terminal = Boolean(runStatus && isTerminalAgentRunStatus(runStatus))
  const recoveryRequired = runStatus === 'failed' || runStatus === 'aborted' || runStatus === 'cancelled'
  const successfulTerminal = runStatus === 'complete' || runStatus === 'finalized'
  let issueCount = input.postExecutionVerify.status === 'ready' ? 0 : Math.max(1, input.postExecutionVerify.issueCount)
  if (!run) issueCount += 1
  if (!terminal) issueCount += 1
  if (!run?.finishedAt) issueCount += 1
  if (successfulTerminal && outputMessageCount === 0 && outputArtifactCount === 0) issueCount += 1
  if (recoveryRequired && !run?.error?.trim()) issueCount += 1
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    runId: input.postExecutionVerify.runId,
    runStatus,
    outputMessageCount,
    outputArtifactCount,
    recoveryRequired,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanProjection(input: {
  projectId: string
  lifecycleCompletionVerify: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus']
    issueCount: number
    runId: string | null
    runStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunStatus']
    recoveryRequired: boolean
  }
}): {
  id: string
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus']
  issueCount: number
  planKind: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanKind']
  recommendedAction: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanRecommendedAction']
  recoveryRequired: boolean
} {
  const ready = input.lifecycleCompletionVerify.status === 'ready'
  const planKind = !ready
    ? 'blocked'
    : input.lifecycleCompletionVerify.recoveryRequired
      ? 'manual_recovery'
      : 'archive_success'
  const recommendedAction = !ready
    ? input.lifecycleCompletionVerify.runStatus ? 'repair_missing_evidence' : 'wait_for_terminal_lifecycle'
    : input.lifecycleCompletionVerify.recoveryRequired
      ? 'open_manual_recovery_review'
      : 'archive_run_evidence'
  return {
    id: `crcrrlrp_${input.lifecycleCompletionVerify.runId ?? input.projectId}`,
    status: ready ? 'ready' : 'blocked',
    issueCount: ready ? 0 : Math.max(1, input.lifecycleCompletionVerify.issueCount),
    planKind,
    recommendedAction,
    recoveryRequired: input.lifecycleCompletionVerify.recoveryRequired,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalProjection(input: {
  recoveryPlan: {
    id: string
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus']
    planKind: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanKind']
    recoveryRequired: boolean
  }
  approvals: ProjectApprovalRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus']
  approvalId: string | null
} {
  if (input.recoveryPlan.status !== 'ready') {
    return { status: 'blocked', approvalId: null }
  }
  if (input.recoveryPlan.planKind !== 'manual_recovery' || !input.recoveryPlan.recoveryRequired) {
    return { status: 'none', approvalId: null }
  }
  const approval = latestCheckpointRestoreRuntimeRunnerLifecycleRecoveryApproval(input.approvals, input.recoveryPlan.id)
  if (approval?.approvalStatus === 'APPROVED') return { status: 'approved', approvalId: approval.approvalId }
  if (approval?.approvalStatus === 'REQUESTED') return { status: 'requested', approvalId: approval.approvalId }
  return { status: 'none', approvalId: approval?.approvalId ?? null }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanProjection(input: {
  recoveryPlan: {
    id: string
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus']
    planKind: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanKind']
    recoveryRequired: boolean
  }
  recoveryApproval: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus']
    approvalId: string | null
  }
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  if (
    input.recoveryPlan.status !== 'ready'
    || input.recoveryPlan.planKind !== 'manual_recovery'
    || !input.recoveryPlan.recoveryRequired
    || input.recoveryApproval.status !== 'approved'
    || !input.recoveryApproval.approvalId
  ) {
    return { status: 'blocked', issueCount: 1, idempotencyKey: null }
  }

  return {
    status: 'ready',
    issueCount: 0,
    idempotencyKey: checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionIdempotencyKey(
      input.recoveryPlan.id,
      input.recoveryApproval.approvalId,
    ),
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunProjection(input: {
  recoveryExecutionPlan: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus']
    issueCount: number
    idempotencyKey: string | null
  }
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  if (input.recoveryExecutionPlan.status !== 'ready' || !input.recoveryExecutionPlan.idempotencyKey) {
    return { status: 'blocked', issueCount: Math.max(1, input.recoveryExecutionPlan.issueCount), idempotencyKey: null }
  }

  return {
    status: 'ready',
    issueCount: 0,
    idempotencyKey: checkpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey(
      input.recoveryExecutionPlan.idempotencyKey,
    ),
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationProjection(input: {
  recoveryMutationDryRun: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus']
    issueCount: number
    idempotencyKey: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus']
  issueCount: number
  auditEventId: string | null
} {
  if (!input.recoveryMutationDryRun.idempotencyKey || input.recoveryMutationDryRun.status !== 'ready') {
    return { status: 'blocked', issueCount: Math.max(1, input.recoveryMutationDryRun.issueCount), auditEventId: null }
  }
  const event = input.projectEvents.find((entry) =>
    entry.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_REQUESTED_EVENT
    && entry.idempotencyKey === input.recoveryMutationDryRun.idempotencyKey)
  if (event) return { status: 'executed', issueCount: 0, auditEventId: event.id }
  return { status: 'ready', issueCount: 0, auditEventId: null }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyProjection(input: {
  recoveryMutation: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus']
    issueCount: number
    auditEventId: string | null
  }
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus']
  issueCount: number
  auditEventId: string | null
} {
  if (input.recoveryMutation.status !== 'executed' || !input.recoveryMutation.auditEventId) {
    return { status: 'blocked', issueCount: Math.max(1, input.recoveryMutation.issueCount), auditEventId: input.recoveryMutation.auditEventId }
  }
  return { status: 'ready', issueCount: 0, auditEventId: input.recoveryMutation.auditEventId }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanProjection(input: {
  postMutationVerify: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus']
    issueCount: number
    auditEventId: string | null
  }
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  if (input.postMutationVerify.status !== 'ready' || !input.postMutationVerify.auditEventId) {
    return { status: 'blocked', issueCount: Math.max(1, input.postMutationVerify.issueCount), idempotencyKey: null }
  }
  return {
    status: 'ready',
    issueCount: 0,
    idempotencyKey: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionIdempotencyKey(input.postMutationVerify.auditEventId),
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunProjection(input: {
  retryExecutionPlan: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus']
    issueCount: number
    idempotencyKey: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  if (input.retryExecutionPlan.status !== 'ready' || !input.retryExecutionPlan.idempotencyKey) {
    return { status: 'blocked', issueCount: Math.max(1, input.retryExecutionPlan.issueCount), idempotencyKey: null }
  }
  const idempotencyKey = checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey(
    input.retryExecutionPlan.idempotencyKey,
  )
  const duplicateEvent = input.projectEvents.find((entry) => entry.idempotencyKey === idempotencyKey)
  if (duplicateEvent) return { status: 'blocked', issueCount: 1, idempotencyKey }
  return { status: 'ready', issueCount: 0, idempotencyKey }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationProjection(input: {
  retryMutationDryRun: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus']
    issueCount: number
    idempotencyKey: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus']
  issueCount: number
  auditEventId: string | null
} {
  if (!input.retryMutationDryRun.idempotencyKey) {
    return { status: 'blocked', issueCount: Math.max(1, input.retryMutationDryRun.issueCount), auditEventId: null }
  }
  const event = input.projectEvents.find((entry) =>
    entry.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_REQUESTED_EVENT
    && entry.idempotencyKey === input.retryMutationDryRun.idempotencyKey)
  if (event) return { status: 'executed', issueCount: 0, auditEventId: event.id }
  if (input.retryMutationDryRun.status !== 'ready') {
    return { status: 'blocked', issueCount: Math.max(1, input.retryMutationDryRun.issueCount), auditEventId: null }
  }
  return { status: 'ready', issueCount: 0, auditEventId: null }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyProjection(input: {
  retryMutation: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus']
    issueCount: number
    auditEventId: string | null
  }
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus']
  issueCount: number
  auditEventId: string | null
} {
  if (input.retryMutation.status !== 'executed' || !input.retryMutation.auditEventId) {
    return { status: 'blocked', issueCount: Math.max(1, input.retryMutation.issueCount), auditEventId: input.retryMutation.auditEventId }
  }
  return { status: 'ready', issueCount: 0, auditEventId: input.retryMutation.auditEventId }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateProjection(input: {
  retryPostMutationVerify: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus']
    issueCount: number
    auditEventId: string | null
  }
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus']
  issueCount: number
  auditEventId: string | null
} {
  if (input.retryPostMutationVerify.status !== 'ready' || !input.retryPostMutationVerify.auditEventId) {
    return {
      status: 'blocked',
      issueCount: Math.max(1, input.retryPostMutationVerify.issueCount),
      auditEventId: input.retryPostMutationVerify.auditEventId,
    }
  }
  return { status: 'ready', issueCount: 0, auditEventId: input.retryPostMutationVerify.auditEventId }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterProjection(input: {
  retryExecutionGate: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus']
    issueCount: number
    auditEventId: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus']
  issueCount: number
  auditEventId: string | null
  runId: string | null
} {
  const event = input.projectEvents.find((entry) =>
    entry.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT
    && stringPayload(entry.payload, 'retryMutationAuditEventId') === input.retryExecutionGate.auditEventId)
  if (event) {
    return {
      status: 'executed',
      issueCount: 0,
      auditEventId: event.id,
      runId: stringPayload(event.payload, 'retryRunId'),
    }
  }
  if (input.retryExecutionGate.status !== 'ready' || !input.retryExecutionGate.auditEventId) {
    return {
      status: 'blocked',
      issueCount: Math.max(1, input.retryExecutionGate.issueCount),
      auditEventId: null,
      runId: null,
    }
  }
  return { status: 'ready', issueCount: 0, auditEventId: null, runId: null }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyProjection(input: {
  retryExecutionAdapter: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus']
    issueCount: number
    auditEventId: string | null
    runId: string | null
  }
  projectOutbox: ProjectEventOutboxRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus']
  issueCount: number
  auditEventId: string | null
  runId: string | null
} {
  const outbox = input.retryExecutionAdapter.auditEventId
    ? input.projectOutbox.find((entry) => entry.eventId === input.retryExecutionAdapter.auditEventId) ?? null
    : null
  let issueCount = input.retryExecutionAdapter.status === 'executed' ? 0 : Math.max(1, input.retryExecutionAdapter.issueCount)
  if (!input.retryExecutionAdapter.auditEventId) issueCount += 1
  if (!input.retryExecutionAdapter.runId) issueCount += 1
  if (!outbox) issueCount += 1
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    auditEventId: input.retryExecutionAdapter.auditEventId,
    runId: input.retryExecutionAdapter.runId,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyProjection(input: {
  retryPostExecutionVerify: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus']
    issueCount: number
    runId: string | null
  }
  agentRuns: AgentRunRow[]
  messages: MessageRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus']
  issueCount: number
  runId: string | null
  runStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunStatus']
  outputMessageCount: number
  outputArtifactCount: number
  recoveryRequired: boolean
} {
  const run = input.retryPostExecutionVerify.runId
    ? input.agentRuns.find((candidate) => candidate.id === input.retryPostExecutionVerify.runId) ?? null
    : null
  const outputMessages = input.retryPostExecutionVerify.runId
    ? input.messages.filter((message) => message.runId === input.retryPostExecutionVerify.runId)
    : []
  const outputMessageCount = outputMessages.filter((message) => message.role === 'agent' && message.status === 'complete').length
  const outputArtifactCount = outputMessages.reduce((sum, message) => sum + countArtifactRefs(message), 0)
  const runStatus = run?.status ?? null
  const terminal = Boolean(runStatus && isTerminalAgentRunStatus(runStatus))
  const recoveryRequired = runStatus === 'failed' || runStatus === 'aborted' || runStatus === 'cancelled'
  const successfulTerminal = runStatus === 'complete' || runStatus === 'finalized'
  let issueCount = input.retryPostExecutionVerify.status === 'ready' ? 0 : Math.max(1, input.retryPostExecutionVerify.issueCount)
  if (!run) issueCount += 1
  if (!terminal) issueCount += 1
  if (!run?.finishedAt) issueCount += 1
  if (successfulTerminal && outputMessageCount === 0 && outputArtifactCount === 0) issueCount += 1
  if (recoveryRequired && !run?.error?.trim()) issueCount += 1
  return {
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    runId: input.retryPostExecutionVerify.runId,
    runStatus,
    outputMessageCount,
    outputArtifactCount,
    recoveryRequired,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanProjection(input: {
  retryLifecycleCompletionVerify: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus']
    issueCount: number
    runId: string | null
    runStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunStatus']
    outputMessageCount: number
    outputArtifactCount: number
    recoveryRequired: boolean
  }
}): {
  id: string
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus']
  issueCount: number
  planKind: NonNullable<GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanKind']>
  recommendedAction: NonNullable<GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecommendedAction']>
  recoveryRequired: boolean
} {
  const verification = input.retryLifecycleCompletionVerify
  const successOutcome = verification.runStatus === 'complete' || verification.runStatus === 'finalized'
  const failureOutcome = verification.runStatus === 'failed' || verification.runStatus === 'aborted' || verification.runStatus === 'cancelled'
  const planKind = verification.status === 'ready'
    ? successOutcome
      ? 'archive_retry_success'
      : failureOutcome
        ? 'manual_retry_recovery'
        : 'blocked'
    : 'blocked'
  const recommendedAction = planKind === 'archive_retry_success'
    ? 'archive_retry_success_evidence'
    : planKind === 'manual_retry_recovery'
      ? 'open_manual_retry_recovery_review'
      : verification.runId
        ? 'repair_missing_retry_evidence'
        : 'wait_for_retry_terminal_lifecycle'
  let issueCount = verification.status === 'ready' ? 0 : Math.max(1, verification.issueCount)
  if (!successOutcome && !failureOutcome) issueCount += 1
  if (planKind === 'blocked') issueCount = Math.max(1, issueCount)
  return {
    id: `crcrrlrrop_${verification.runId ?? 'blocked'}`,
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    planKind,
    recommendedAction,
    recoveryRequired: verification.recoveryRequired,
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalProjection(input: {
  retryOutcomePlan: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus']
    planKind: NonNullable<GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanKind']>
    recoveryRequired: boolean
  }
  approvals: ProjectApprovalRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus']
  approvalId: string | null
  approvalVersion: number | null
} {
  if (input.retryOutcomePlan.status !== 'ready') return { status: 'blocked', approvalId: null, approvalVersion: null }
  if (input.retryOutcomePlan.planKind === 'archive_retry_success') return { status: 'none', approvalId: null, approvalVersion: null }
  if (input.retryOutcomePlan.planKind !== 'manual_retry_recovery' || !input.retryOutcomePlan.recoveryRequired) {
    return { status: 'blocked', approvalId: null, approvalVersion: null }
  }

  const approval = latestCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApproval(input.approvals)
  if (!approval) return { status: 'blocked', approvalId: null, approvalVersion: null }
  if (approval.approvalStatus === 'APPROVED') return { status: 'approved', approvalId: approval.approvalId, approvalVersion: approval.approvalVersion }
  if (approval.approvalStatus === 'REQUESTED') return { status: 'requested', approvalId: approval.approvalId, approvalVersion: approval.approvalVersion }
  return { status: 'blocked', approvalId: approval.approvalId, approvalVersion: approval.approvalVersion }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanProjection(input: {
  planId: string
  retryOutcomePlan: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus']
    issueCount: number
    planKind: NonNullable<GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanKind']>
    recommendedAction: NonNullable<GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecommendedAction']>
    recoveryRequired: boolean
  }
  retryOutcomeApproval: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus']
    approvalId: string | null
    approvalVersion: number | null
  }
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  if (
    input.retryOutcomePlan.status !== 'ready'
    || input.retryOutcomePlan.planKind !== 'manual_retry_recovery'
    || !input.retryOutcomePlan.recoveryRequired
    || input.retryOutcomeApproval.status !== 'approved'
    || !input.retryOutcomeApproval.approvalId
  ) {
    return { status: 'blocked', issueCount: Math.max(1, input.retryOutcomePlan.issueCount), idempotencyKey: null }
  }

  return {
    status: 'ready',
    issueCount: 0,
    idempotencyKey: checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionIdempotencyKey(
      input.planId,
      input.retryOutcomeApproval.approvalId,
    ),
  }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunProjection(input: {
  retryOutcomeRecoveryExecutionPlan: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus']
    issueCount: number
    idempotencyKey: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus']
  issueCount: number
  idempotencyKey: string | null
} {
  if (
    input.retryOutcomeRecoveryExecutionPlan.status !== 'ready'
    || !input.retryOutcomeRecoveryExecutionPlan.idempotencyKey
  ) {
    return {
      status: 'blocked',
      issueCount: Math.max(1, input.retryOutcomeRecoveryExecutionPlan.issueCount),
      idempotencyKey: null,
    }
  }
  const idempotencyKey = checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey(
    input.retryOutcomeRecoveryExecutionPlan.idempotencyKey,
  )
  const duplicateEvent = input.projectEvents.find((entry) => entry.idempotencyKey === idempotencyKey)
  if (duplicateEvent) {
    return { status: 'blocked', issueCount: 1, idempotencyKey }
  }
  return { status: 'ready', issueCount: 0, idempotencyKey }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationProjection(input: {
  retryOutcomeMutationDryRun: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus']
    issueCount: number
    idempotencyKey: string | null
  }
  projectEvents: ProjectEventRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus']
  issueCount: number
  auditEventId: string | null
} {
  if (!input.retryOutcomeMutationDryRun.idempotencyKey) {
    return { status: 'blocked', issueCount: Math.max(1, input.retryOutcomeMutationDryRun.issueCount), auditEventId: null }
  }
  const event = input.projectEvents.find((entry) =>
    entry.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT
    && entry.idempotencyKey === input.retryOutcomeMutationDryRun.idempotencyKey)
  if (event) {
    return { status: 'executed', issueCount: 0, auditEventId: event.id }
  }
  if (input.retryOutcomeMutationDryRun.status !== 'ready') {
    return { status: 'blocked', issueCount: Math.max(1, input.retryOutcomeMutationDryRun.issueCount), auditEventId: null }
  }
  return { status: 'ready', issueCount: 0, auditEventId: null }
}

function checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyProjection(input: {
  retryOutcomeMutation: {
    status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus']
    issueCount: number
    auditEventId: string | null
  }
  projectEvents: ProjectEventRow[]
  projectOutbox: ProjectEventOutboxRow[]
}): {
  status: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyStatus']
  issueCount: number
  auditEventId: string | null
} {
  const auditEvent = input.retryOutcomeMutation.auditEventId
    ? input.projectEvents.find((entry) => entry.id === input.retryOutcomeMutation.auditEventId) ?? null
    : null
  const outbox = auditEvent
    ? input.projectOutbox.find((entry) => entry.eventId === auditEvent.id) ?? null
    : null
  const payloadComplete = Boolean(
    auditEvent
    && stringPayload(auditEvent.payload, 'retryOutcomeMutationIdempotencyKey')
    && stringPayload(auditEvent.payload, 'retryOutcomeRecoveryExecutionPlanId')
    && stringPayload(auditEvent.payload, 'retryOutcomeRecoveryExecutionIdempotencyKey')
    && stringPayload(auditEvent.payload, 'retryOutcomeApprovalId')
    && stringPayload(auditEvent.payload, 'retryOutcomePlanId')
    && stringPayload(auditEvent.payload, 'retryLifecycleCompletionVerificationId')
  )
  const forbiddenRuntimeActions = checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationForbiddenRuntimeActions()
  const checks = [
    auditEvent ? null : 'audit-event',
    auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT ? null : 'audit-event-type',
    outbox ? null : 'outbox',
    payloadComplete ? null : 'payload',
    input.retryOutcomeMutation.status === 'executed' ? null : 'graph-projection',
    forbiddenRuntimeActions.includes('agentrunner_retry') ? null : 'runner-retry',
    forbiddenRuntimeActions.includes('runner_queue_mutation') && forbiddenRuntimeActions.includes('task_lease_mutation') ? null : 'queue-lease',
    forbiddenRuntimeActions.includes('langgraph_adapter') ? null : 'langgraph',
  ].filter(Boolean)
  return {
    status: checks.length === 0 ? 'ready' : 'blocked',
    issueCount: checks.length,
    auditEventId: auditEvent?.id ?? input.retryOutcomeMutation.auditEventId,
  }
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification(input: {
  dryRun: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun
  auditEvent: ProjectEventRow | null
  outbox: ProjectEventOutboxRow | null
  graphProjectionStatus: GraphRunProjection['checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus']
}): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification {
  const forbiddenRuntimeActions = checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationForbiddenRuntimeActions()
  const auditEventTypeValid = input.auditEvent?.type === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT
  const retryOutcomeMutationIdempotencyKey = input.auditEvent
    ? stringPayload(input.auditEvent.payload, 'retryOutcomeMutationIdempotencyKey') ?? input.dryRun.retryOutcomeMutationIdempotencyKey
    : input.dryRun.retryOutcomeMutationIdempotencyKey
  const retryOutcomeRecoveryExecutionPlanId = input.auditEvent
    ? stringPayload(input.auditEvent.payload, 'retryOutcomeRecoveryExecutionPlanId') ?? input.dryRun.retryOutcomeRecoveryExecutionPlanId
    : input.dryRun.retryOutcomeRecoveryExecutionPlanId
  const retryOutcomeRecoveryExecutionIdempotencyKey = input.auditEvent
    ? stringPayload(input.auditEvent.payload, 'retryOutcomeRecoveryExecutionIdempotencyKey') ?? input.dryRun.retryOutcomeRecoveryExecutionIdempotencyKey
    : input.dryRun.retryOutcomeRecoveryExecutionIdempotencyKey
  const retryOutcomeApprovalId = input.auditEvent
    ? stringPayload(input.auditEvent.payload, 'retryOutcomeApprovalId') ?? input.dryRun.retryOutcomeApprovalId
    : input.dryRun.retryOutcomeApprovalId
  const retryOutcomeApprovalStatus = input.auditEvent
    ? (stringPayload(input.auditEvent.payload, 'retryOutcomeApprovalStatus') as CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification['retryOutcomeApprovalStatus']) ?? input.dryRun.retryOutcomeApprovalStatus
    : input.dryRun.retryOutcomeApprovalStatus
  const retryOutcomeApprovalVersion = input.auditEvent
    ? numberPayload(input.auditEvent.payload, 'retryOutcomeApprovalVersion') ?? input.dryRun.retryOutcomeApprovalVersion
    : input.dryRun.retryOutcomeApprovalVersion
  const retryOutcomePlanId = input.auditEvent
    ? stringPayload(input.auditEvent.payload, 'retryOutcomePlanId') ?? input.dryRun.retryOutcomePlanId
    : input.dryRun.retryOutcomePlanId
  const retryOutcomePlanStatus = input.auditEvent
    ? (stringPayload(input.auditEvent.payload, 'retryOutcomePlanStatus') as CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification['retryOutcomePlanStatus']) ?? input.dryRun.retryOutcomePlanStatus
    : input.dryRun.retryOutcomePlanStatus
  const retryOutcomePlanKind = input.auditEvent
    ? (stringPayload(input.auditEvent.payload, 'retryOutcomePlanKind') as CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification['retryOutcomePlanKind']) ?? input.dryRun.retryOutcomePlanKind
    : input.dryRun.retryOutcomePlanKind
  const retryOutcomeRecommendedAction = input.auditEvent
    ? (stringPayload(input.auditEvent.payload, 'retryOutcomeRecommendedAction') as CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification['retryOutcomeRecommendedAction']) ?? input.dryRun.retryOutcomeRecommendedAction
    : input.dryRun.retryOutcomeRecommendedAction
  const retryLifecycleCompletionVerificationId = input.auditEvent
    ? stringPayload(input.auditEvent.payload, 'retryLifecycleCompletionVerificationId') ?? input.dryRun.retryLifecycleCompletionVerificationId
    : input.dryRun.retryLifecycleCompletionVerificationId
  const retryRunId = input.auditEvent
    ? stringPayload(input.auditEvent.payload, 'retryRunId') ?? input.dryRun.retryRunId
    : input.dryRun.retryRunId
  const retryOutcomeMutationDryRunStatus = input.auditEvent ? 'ready' : input.dryRun.status
  const payloadComplete = Boolean(
    retryOutcomeMutationIdempotencyKey
    && retryOutcomeRecoveryExecutionPlanId
    && retryOutcomeRecoveryExecutionIdempotencyKey
    && retryOutcomeApprovalId
    && retryOutcomePlanId
    && retryLifecycleCompletionVerificationId
  )
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification['checks'] = [
    {
      id: 'retry-outcome-mutation-audit-event-present',
      status: input.auditEvent ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Retry outcome audit event ${input.auditEvent.id} exists.`
        : `Retry outcome audit event is required for ${retryOutcomeMutationIdempotencyKey ?? 'the dry-run idempotency key'}.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'retry-outcome-mutation-audit-event-type-valid',
      status: auditEventTypeValid ? 'pass' : 'fail',
      detail: input.auditEvent
        ? `Retry outcome audit event ${input.auditEvent.id} is ${input.auditEvent.type}.`
        : `Retry outcome audit event ${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_REQUESTED_EVENT} is required.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'retry-outcome-mutation-outbox-present',
      status: input.outbox ? 'pass' : 'fail',
      detail: input.outbox
        ? `Retry outcome outbox ${input.outbox.id} exists for event ${input.outbox.eventId}.`
        : 'Retry outcome outbox entry is required for the audit event.',
      evidenceId: input.outbox?.id ?? null,
    },
    {
      id: 'retry-outcome-mutation-payload-complete',
      status: payloadComplete ? 'pass' : 'fail',
      detail: payloadComplete
        ? 'Retry outcome dry-run payload is complete.'
        : 'Retry outcome dry-run payload is missing the expected idempotency or recovery plan evidence.',
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'graph-projection-executed',
      status: input.graphProjectionStatus === 'executed' ? 'pass' : 'fail',
      detail: input.graphProjectionStatus === 'executed'
        ? 'Graph projection reports the retry outcome mutation as executed.'
        : `Graph projection reports the retry outcome mutation as ${input.graphProjectionStatus ?? 'unavailable'}.`,
      evidenceId: input.auditEvent?.id ?? null,
    },
    {
      id: 'runner-retry-still-forbidden',
      status: forbiddenRuntimeActions.includes('agentrunner_retry') ? 'pass' : 'fail',
      detail: forbiddenRuntimeActions.includes('agentrunner_retry')
        ? 'Agent runner retry remains forbidden.'
        : 'Agent runner retry must remain forbidden.',
      evidenceId: null,
    },
    {
      id: 'queue-lease-still-forbidden',
      status:
        forbiddenRuntimeActions.includes('runner_queue_mutation')
        && forbiddenRuntimeActions.includes('task_lease_mutation')
        && forbiddenRuntimeActions.includes('worker_lease_mutation')
          ? 'pass'
          : 'fail',
      detail:
        forbiddenRuntimeActions.includes('runner_queue_mutation')
        && forbiddenRuntimeActions.includes('task_lease_mutation')
        && forbiddenRuntimeActions.includes('worker_lease_mutation')
          ? 'Queue and lease mutations remain forbidden.'
          : 'Queue and lease mutations must remain forbidden.',
      evidenceId: null,
    },
    {
      id: 'langgraph-still-forbidden',
      status: forbiddenRuntimeActions.includes('langgraph_adapter') ? 'pass' : 'fail',
      detail: forbiddenRuntimeActions.includes('langgraph_adapter')
        ? 'LangGraph adapter remains forbidden.'
        : 'LangGraph adapter must remain forbidden.',
      evidenceId: null,
    },
  ]
  const issueCount = checks.filter((check) => check.status === 'fail').length
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerificationSchema.parse({
    id: `crcrrlrropmv_${input.dryRun.retryOutcomeRecoveryExecutionPlanId ?? 'blocked'}`,
    projectId: input.dryRun.projectId,
    status: issueCount === 0 ? 'ready' : 'blocked',
    issueCount,
    blockedReasons,
    retryOutcomeMutationDryRunId: input.dryRun.id,
    retryOutcomeMutationDryRunStatus,
    retryOutcomeMutationIdempotencyKey,
    retryOutcomeRecoveryExecutionPlanId,
    retryOutcomeRecoveryExecutionIdempotencyKey,
    retryOutcomeApprovalId,
    retryOutcomeApprovalStatus,
    retryOutcomeApprovalVersion,
    retryOutcomePlanId,
    retryOutcomePlanStatus,
    retryOutcomePlanKind,
    retryOutcomeRecommendedAction,
    retryLifecycleCompletionVerificationId,
    retryRunId,
    auditEventId: input.auditEvent?.id ?? null,
    outboxId: input.outbox?.id ?? null,
    graphProjectionStatus: input.graphProjectionStatus,
    checks,
    forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_post_mutation_verify_only_no_retry',
    evidence: [],
    generatedAt: Date.now(),
  })
}

function isTerminalAgentRunStatus(status: AgentRunRow['status']): status is 'complete' | 'failed' | 'aborted' | 'cancelled' | 'finalized' {
  return status === 'complete' || status === 'failed' || status === 'aborted' || status === 'cancelled' || status === 'finalized'
}

function countArtifactRefs(message: MessageRow): number {
  return message.parts.filter((part) => typeof part === 'object' && part !== null && 'type' in part && part.type === 'artifact_ref').length
}

function latestCheckpointRestoreRuntimeDispatchApprovalForIdempotencyKey(
  approvals: ProjectApprovalRow[],
  dispatchIdempotencyKey: string | null,
): CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord | null {
  if (!dispatchIdempotencyKey) return null
  const records = approvals
    .map(approvalToCheckpointRestoreRuntimeDispatchApprovalRecord)
    .filter((record): record is CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord => record !== null)
    .filter((record) => record.dispatchIdempotencyKey === dispatchIdempotencyKey)
    .sort((a, b) => a.requestedAt - b.requestedAt)
  return records.at(-1) ?? null
}

function latestCheckpointRestoreRuntimeRunnerLifecycleRecoveryApproval(
  approvals: ProjectApprovalRow[],
  recoveryPlanId: string,
): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord | null {
  const records = approvals
    .map(approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRecord)
    .filter((record): record is CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord => record !== null)
    .filter((record) => record.recoveryPlanId === recoveryPlanId)
    .sort((a, b) => a.requestedAt - b.requestedAt)
  return records.at(-1) ?? null
}

function approvalToCheckpointRestoreRuntimeDispatchApprovalRecord(
  approval: ProjectApprovalRow,
): CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord | null {
  if (approval.request.kind !== CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_APPROVAL_KIND) return null
  const parsed = CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecordSchema.safeParse({
    id: `crcrda_${approval.id}`,
    projectId: approval.projectId,
    approvalId: approval.id,
    approvalStatus: approval.status,
    approvalVersion: approval.version,
    dispatchDryRunId: approval.request.dispatchDryRunId,
    dispatchDryRunStatus: approval.request.dispatchDryRunStatus,
    dispatchIdempotencyKey: approval.request.dispatchIdempotencyKey,
    runtimeExecutionPlanId: approval.request.runtimeExecutionPlanId,
    checkpointRestoreDecisionId: approval.request.checkpointRestoreDecisionId,
    resumeApprovalId: approval.request.resumeApprovalId,
    checkpointId: approval.request.checkpointId,
    requestedBy: approval.request.requestedBy ?? approval.resolvedBy ?? 'unknown',
    reason: approval.request.reason ?? null,
    executionPolicy: approval.request.executionPolicy,
    forbiddenRuntimeActions: approval.request.forbiddenRuntimeActions ?? [],
    requestedAt: approval.createdAt,
  })
  return parsed.success ? parsed.data : null
}

function approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRecord(
  approval: ProjectApprovalRow,
): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord | null {
  if (approval.request.kind !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_APPROVAL_KIND) return null
  const parsed = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecordSchema.safeParse({
    id: `crcrrlra_${approval.id}`,
    projectId: approval.projectId,
    approvalId: approval.id,
    approvalStatus: approval.status,
    approvalVersion: approval.version,
    recoveryPlanId: approval.request.recoveryPlanId,
    recoveryPlanStatus: approval.request.recoveryPlanStatus,
    recoveryPlanKind: approval.request.recoveryPlanKind,
    lifecycleCompletionVerificationId: approval.request.lifecycleCompletionVerificationId,
    runId: approval.request.runId,
    recoveryRequired: approval.request.recoveryRequired,
    requestedBy: approval.request.requestedBy ?? approval.resolvedBy ?? 'unknown',
    reason: approval.request.reason ?? null,
    executionPolicy: approval.request.executionPolicy,
    forbiddenRuntimeActions: approval.request.forbiddenRuntimeActions ?? [],
    requestedAt: approval.createdAt,
  })
  return parsed.success ? parsed.data : null
}

function latestCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApproval(
  approvals: ProjectApprovalRow[],
): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord | null {
  const records = approvals
    .map(approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord)
    .filter((record): record is CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord => record !== null)
    .sort((a, b) => a.requestedAt - b.requestedAt)
  return records.at(-1) ?? null
}

function approvalToCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord(
  approval: ProjectApprovalRow,
): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecord | null {
  if (approval.request.kind !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_APPROVAL_KIND) return null
  const parsed = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecordSchema.safeParse({
    id: `crcrrlrroa_${approval.id}`,
    projectId: approval.projectId,
    approvalId: approval.id,
    approvalStatus: approval.status,
    approvalVersion: approval.version,
    retryOutcomePlanId: approval.request.retryOutcomePlanId,
    retryOutcomePlanStatus: approval.request.retryOutcomePlanStatus,
    retryOutcomePlanKind: approval.request.retryOutcomePlanKind,
    recommendedAction: approval.request.recommendedAction,
    retryLifecycleCompletionVerificationId: approval.request.retryLifecycleCompletionVerificationId,
    retryRunId: approval.request.retryRunId,
    recoveryRequired: approval.request.recoveryRequired,
    requestedBy: approval.request.requestedBy ?? approval.resolvedBy ?? 'unknown',
    reason: approval.request.reason ?? null,
    executionPolicy: approval.request.executionPolicy,
    forbiddenRuntimeActions: approval.request.forbiddenRuntimeActions ?? [],
    requestedAt: approval.createdAt,
  })
  return parsed.success ? parsed.data : null
}

function buildCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun(input: {
  executionGate: CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate
  tasks: ProjectTaskRow[]
  workerLeases: WorkerLeaseRow[]
  duplicateDispatchEvent: ProjectEventRow | null
}): CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun {
  const now = Date.now()
  const activeTaskLeaseIds = activeRunnerLeaseTaskIds(input.tasks, now)
  const activeWorkerLeaseIds = activeWorkerLeaseIdsForProject(input.workerLeases, now)
  const dispatchIdempotencyKey = input.executionGate.idempotencyKey
    ? checkpointRestoreRuntimeResumeDispatchIdempotencyKey(input.executionGate.idempotencyKey)
    : null
  const langGraphForbidden = input.executionGate.forbiddenRuntimeActions.includes('langgraph_adapter')
  const checks: CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun['checks'] = [
    {
      id: 'execution-gate-ready',
      status: input.executionGate.status === 'ready' ? 'pass' : 'fail',
      detail: input.executionGate.status === 'ready'
        ? `Runtime resume execution gate ${input.executionGate.id} is ready.`
        : `Runtime resume execution gate ${input.executionGate.id} is ${input.executionGate.status}.`,
      evidenceId: input.executionGate.auditEventId,
    },
    {
      id: 'dispatch-idempotency-key-available',
      status: dispatchIdempotencyKey ? 'pass' : 'fail',
      detail: dispatchIdempotencyKey
        ? `Dispatch idempotency key ${dispatchIdempotencyKey} is available.`
        : 'Dispatch dry-run requires the runtime resume idempotency key.',
      evidenceId: input.executionGate.auditEventId,
    },
    {
      id: 'duplicate-dispatch-event-absent',
      status: input.duplicateDispatchEvent ? 'fail' : 'pass',
      detail: input.duplicateDispatchEvent
        ? `Existing dispatch event ${input.duplicateDispatchEvent.id} already uses this idempotency key.`
        : 'No existing runtime resume dispatch event uses this idempotency key.',
      evidenceId: input.duplicateDispatchEvent?.id ?? null,
    },
    {
      id: 'no-active-task-leases',
      status: activeTaskLeaseIds.length === 0 ? 'pass' : 'fail',
      detail: activeTaskLeaseIds.length === 0
        ? 'No active task leases would block future runner dispatch.'
        : `Active task leases would block future runner dispatch: ${activeTaskLeaseIds.join(', ')}.`,
      evidenceId: activeTaskLeaseIds[0] ?? null,
    },
    {
      id: 'no-active-worker-leases',
      status: activeWorkerLeaseIds.length === 0 ? 'pass' : 'fail',
      detail: activeWorkerLeaseIds.length === 0
        ? 'No active worker leases would block future runner dispatch.'
        : `Active worker leases would block future runner dispatch: ${activeWorkerLeaseIds.join(', ')}.`,
      evidenceId: activeWorkerLeaseIds[0] ?? null,
    },
    {
      id: 'kill-switch-required',
      status: 'pass',
      detail: 'Future runner dispatch must keep a kill switch before any AgentRunner call.',
      evidenceId: input.executionGate.auditEventId,
    },
    {
      id: 'runner-dispatch-simulated-only',
      status: 'pass',
      detail: 'This dry-run simulates runner dispatch impact and performs no AgentRunner dispatch.',
      evidenceId: input.executionGate.auditEventId,
    },
    {
      id: 'langgraph-still-forbidden',
      status: langGraphForbidden ? 'pass' : 'fail',
      detail: langGraphForbidden
        ? 'LangGraph adapter execution remains forbidden in dispatch dry-run.'
        : 'LangGraph adapter execution must remain forbidden in dispatch dry-run.',
      evidenceId: input.executionGate.auditEventId,
    },
  ]
  const blockedReasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)
  const expectedEffects: CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun['expectedEffects'] = [
    {
      domain: 'runner_dispatch',
      count: input.executionGate.status === 'ready' ? 1 : 0,
      mode: 'simulated',
      detail: 'Would dispatch one manual runtime resume boundary in a future mutation gate.',
    },
    {
      domain: 'runner_queue',
      count: input.executionGate.status === 'ready' ? 1 : 0,
      mode: 'simulated',
      detail: 'Would enqueue one runner resume work item only after a later approved mutation gate.',
    },
    {
      domain: 'task_lease',
      count: activeTaskLeaseIds.length,
      mode: activeTaskLeaseIds.length === 0 ? 'unchanged' : 'forbidden',
      detail: activeTaskLeaseIds.length === 0
        ? 'No task lease changes are simulated.'
        : 'Active task leases must remain unchanged and block future dispatch.',
    },
    {
      domain: 'worker_lease',
      count: activeWorkerLeaseIds.length,
      mode: activeWorkerLeaseIds.length === 0 ? 'unchanged' : 'forbidden',
      detail: activeWorkerLeaseIds.length === 0
        ? 'No worker lease changes are simulated.'
        : 'Active worker leases must remain unchanged and block future dispatch.',
    },
    {
      domain: 'project_event',
      count: input.executionGate.status === 'ready' ? 1 : 0,
      mode: 'simulated',
      detail: 'Would append one future dispatch requested audit event, but this dry-run writes nothing.',
    },
    {
      domain: 'langgraph_adapter',
      count: 0,
      mode: 'forbidden',
      detail: 'LangGraph adapter execution remains outside this dry-run.',
    },
  ]

  return CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRunSchema.parse({
    id: `crcrdd_${input.executionGate.checkpointRestoreDecisionId ?? input.executionGate.projectId}`,
    projectId: input.executionGate.projectId,
    status: blockedReasons.length === 0 ? 'ready' : 'blocked',
    issueCount: blockedReasons.length,
    blockedReasons,
    executionGateStatus: input.executionGate.status,
    executionGateIssueCount: input.executionGate.issueCount,
    executionGateId: input.executionGate.id,
    runtimeExecutionPlanId: input.executionGate.runtimeExecutionPlanId,
    checkpointRestoreDecisionId: input.executionGate.checkpointRestoreDecisionId,
    resumeApprovalId: input.executionGate.resumeApprovalId,
    checkpointId: input.executionGate.checkpointId,
    idempotencyKey: input.executionGate.idempotencyKey,
    dispatchIdempotencyKey,
    duplicateDispatchEventId: input.duplicateDispatchEvent?.id ?? null,
    activeTaskLeaseIds,
    activeWorkerLeaseIds,
    killSwitchRequired: true,
    expectedEffects,
    checks,
    forbiddenRuntimeActions: input.executionGate.forbiddenRuntimeActions,
    executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_dry_run_only_no_runner_dispatch',
    evidence: input.executionGate.evidence,
    generatedAt: now,
  })
}

function buildCheckpointResumeRestoreMutationDryRun(input: {
  plan: CheckpointResumeRestoreExecutionPlan
  duplicateEvent: ProjectEventRow | null
}): CheckpointResumeRestoreMutationDryRun {
  const cursorDomain = input.plan.touchedDomains.find((domain) => domain.id === 'project_event_cursor') ?? null
  const cursorRegression = input.plan.touchedDomains.some((domain) => (
    domain.id === 'project_event_cursor' && domain.detail.includes('delta -')
  ))
  const rollbackCovered = input.plan.rollbackPrerequisites.length > 0 && input.plan.humanConfirmationPoints.length > 0
  const validationChecks: CheckpointResumeRestoreMutationDryRun['validationChecks'] = [
    {
      id: 'restore-execution-plan-ready',
      status: input.plan.status === 'ready' && input.plan.issueCount === 0 ? 'pass' : 'fail',
      detail: input.plan.status === 'ready' && input.plan.issueCount === 0
        ? `Restore execution plan ${input.plan.id} is ready.`
        : `Restore execution plan ${input.plan.id} is ${input.plan.status} with ${input.plan.issueCount} issues.`,
      evidenceId: input.plan.id,
    },
    {
      id: 'idempotency-key-available',
      status: input.plan.idempotencyKey ? 'pass' : 'fail',
      detail: input.plan.idempotencyKey
        ? `Restore idempotency key ${input.plan.idempotencyKey} is available for simulation.`
        : 'Restore mutation dry-run requires a deterministic idempotency key.',
      evidenceId: input.plan.idempotencyKey,
    },
    {
      id: 'duplicate-idempotency-absent',
      status: input.duplicateEvent ? 'fail' : 'pass',
      detail: input.duplicateEvent
        ? `Restore idempotency key already appears in event ${input.duplicateEvent.id}.`
        : 'No existing restore event uses this idempotency key.',
      evidenceId: input.duplicateEvent?.id ?? null,
    },
    {
      id: 'event-cursor-not-regressed',
      status: cursorRegression ? 'fail' : 'pass',
      detail: cursorDomain?.detail ?? 'No cursor domain is available in the restore execution plan.',
      evidenceId: input.plan.checkpointId,
    },
    {
      id: 'rollback-coverage-present',
      status: rollbackCovered ? 'pass' : 'fail',
      detail: rollbackCovered
        ? 'Rollback prerequisites and human confirmation points are present.'
        : 'Rollback prerequisites and human confirmation points are required.',
      evidenceId: input.plan.restoreReadinessId,
    },
    {
      id: 'runner-state-unchanged',
      status: 'pass',
      detail: 'Dry-run does not mutate runner leases, queues, retries, or AgentRunner dispatch.',
      evidenceId: null,
    },
  ]
  const blockedReasons = [
    ...input.plan.blockedReasons,
    ...validationChecks.filter((check) => check.status === 'fail').map((check) => check.detail),
  ]
  const status = blockedReasons.length === 0 ? 'ready' : 'blocked'

  return CheckpointResumeRestoreMutationDryRunSchema.parse({
    id: `crrmd_${input.plan.recoveryDecisionId ?? input.plan.resumeApprovalId ?? input.plan.projectId}`,
    projectId: input.plan.projectId,
    status,
    issueCount: blockedReasons.length,
    blockedReasons,
    restoreExecutionPlanId: input.plan.id,
    restoreExecutionPlanStatus: input.plan.status,
    recoveryDecisionId: input.plan.recoveryDecisionId,
    resumeApprovalId: input.plan.resumeApprovalId,
    checkpointId: input.plan.checkpointId,
    idempotencyKey: input.plan.idempotencyKey,
    duplicateEventId: input.duplicateEvent?.id ?? null,
    cursorDelta: readCursorDeltaFromPlan(input.plan),
    validationChecks,
    impacts: [
      {
        id: 'checkpoint-snapshot-apply',
        domain: 'checkpoint',
        status: status === 'ready' ? 'simulated' : 'blocked',
        detail: input.plan.checkpointId
          ? `Would apply checkpoint snapshot ${input.plan.checkpointId}.`
          : 'Checkpoint snapshot cannot be applied because the plan is incomplete.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'project-event-cursor',
        domain: 'event_cursor',
        status: status === 'ready' ? 'simulated' : 'blocked',
        detail: cursorDomain?.detail ?? 'Would verify project event cursor before restore mutation.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'project-status-version',
        domain: 'project_state',
        status: status === 'ready' ? 'simulated' : 'blocked',
        detail: 'Would verify project status/version and apply restored projection in a future mutation gate.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'audit-evidence',
        domain: 'audit_event',
        status: status === 'ready' ? 'simulated' : 'blocked',
        detail: 'Would append restore audit evidence in a future mutation gate.',
        expectedWrites: status === 'ready' ? 1 : 0,
      },
      {
        id: 'rollback-coverage',
        domain: 'rollback',
        status: rollbackCovered ? 'simulated' : 'blocked',
        detail: rollbackCovered
          ? 'Rollback coverage is sufficient for dry-run planning.'
          : 'Rollback coverage is incomplete.',
        expectedWrites: 0,
      },
      {
        id: 'runner-state',
        domain: 'runner_state',
        status: 'unchanged',
        detail: 'Runner state remains unchanged; dispatch must stay in a later approval gate.',
        expectedWrites: 0,
      },
    ],
    forbiddenRuntimeActions: mutationForbiddenRuntimeActions(),
    executionPolicy: 'restore_mutation_dry_run_only_no_mutation',
    evidence: input.plan.evidence,
    generatedAt: Date.now(),
  })
}

function readCursorDeltaFromPlan(plan: CheckpointResumeRestoreExecutionPlan): number | null {
  const cursorDomain = plan.touchedDomains.find((domain) => domain.id === 'project_event_cursor')
  if (!cursorDomain) return null
  const match = cursorDomain.detail.match(/delta (-?\d+)/)
  return match ? Number.parseInt(match[1]!, 10) : null
}

function activeRunnerLeaseTaskIds(tasks: ProjectTaskRow[], now: number): string[] {
  return tasks
    .filter((task) => task.leaseOwner && task.leaseExpiresAt !== null && task.leaseExpiresAt > now)
    .map((task) => task.id)
}

function activeWorkerLeaseIdsForProject(leases: WorkerLeaseRow[], now: number): string[] {
  return leases
    .filter((lease) => lease.status === 'active' && (lease.expiresAt === null || lease.expiresAt > now))
    .map((lease) => lease.id)
}

function latestEventOrdinal(events: ProjectEventRow[]): number | null {
  return events.reduce<number | null>((latest, event) => (
    latest === null || event.eventOrdinal > latest ? event.eventOrdinal : latest
  ), null)
}

async function findMatchingCheckpointResumeDecision(
  projectId: string,
  resumeApprovalId: string,
  expectedApprovalVersion: number,
): Promise<ProjectRecoveryDecisionRow | null> {
  const decisions = await db.query.projectRecoveryDecisions.findMany({
    where: eq(schema.projectRecoveryDecisions.projectId, projectId),
    orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
  })
  return decisions.find((decision) => (
    decision.action === 'checkpoint_resume'
    && decision.payload.resumeApprovalId === resumeApprovalId
    && decision.payload.expectedApprovalVersion === expectedApprovalVersion
  )) ?? null
}

async function findCheckpointResumeAuditEvent(
  projectId: string,
  idempotencyKey: unknown,
): Promise<ProjectEventRow | null> {
  if (typeof idempotencyKey !== 'string' || !idempotencyKey) return null
  return (await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, `checkpoint.resume.executed:${idempotencyKey}`),
    ),
  })) ?? null
}

async function findCheckpointResumeRestoreAuditEvent(
  projectId: string,
  idempotencyKey: string,
): Promise<ProjectEventRow | null> {
  return (await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, `checkpoint.resume.restore:${idempotencyKey}`),
    ),
  })) ?? null
}

async function findCheckpointResumeRestoreIntentDecision(
  projectId: string,
  idempotencyKey: string,
): Promise<ProjectRecoveryDecisionRow | null> {
  const decisions = await db.query.projectRecoveryDecisions.findMany({
    where: and(
      eq(schema.projectRecoveryDecisions.projectId, projectId),
      eq(schema.projectRecoveryDecisions.action, 'checkpoint_resume'),
    ),
    orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
  })
  return decisions.find((decision) => decision.payload.restoreIdempotencyKey === idempotencyKey) ?? null
}

async function findCheckpointResumeCheckpointRestoreAuditEvent(
  projectId: string,
  idempotencyKey: string,
): Promise<ProjectEventRow | null> {
  return (await db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, `checkpoint.resume.checkpoint_restore:${idempotencyKey}`),
    ),
  })) ?? null
}

async function findCheckpointResumeCheckpointRestoreDecision(
  projectId: string,
  idempotencyKey: string,
): Promise<ProjectRecoveryDecisionRow | null> {
  const decisions = await db.query.projectRecoveryDecisions.findMany({
    where: and(
      eq(schema.projectRecoveryDecisions.projectId, projectId),
      eq(schema.projectRecoveryDecisions.action, 'checkpoint_resume'),
    ),
    orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
  })
  return decisions.find((decision) => decision.payload.checkpointRestoreApplied === true && decision.payload.idempotencyKey === idempotencyKey) ?? null
}

async function findCheckpointRestoreRuntimeResumeAuditEvent(
  projectId: string,
  idempotencyKey: string,
): Promise<ProjectEventRow | null> {
  return db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, checkpointRestoreRuntimeResumeEventIdempotencyKey(idempotencyKey)),
    ),
  }).then((row) => row ?? null)
}

async function findCheckpointRestoreRuntimeResumeDispatchEvent(
  projectId: string,
  dispatchIdempotencyKey: string,
): Promise<ProjectEventRow | null> {
  return db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, dispatchIdempotencyKey),
    ),
  }).then((row) => row ?? null)
}

async function findCheckpointRestoreRuntimeResumeRunnerDispatchEvent(
  projectId: string,
  runnerDispatchIdempotencyKey: string,
): Promise<ProjectEventRow | null> {
  return db.query.projectEvents.findFirst({
    where: and(
      eq(schema.projectEvents.projectId, projectId),
      eq(schema.projectEvents.idempotencyKey, runnerDispatchIdempotencyKey),
    ),
  }).then((row) => row ?? null)
}

function findMatchingCheckpointResumeDecisionTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  input: {
    projectId: string
    checkpointId: string
    resumeApprovalId: string
    expectedApprovalVersion: number
  },
): ProjectRecoveryDecisionRow | null {
  const decisions = tx
    .select()
    .from(schema.projectRecoveryDecisions)
    .where(and(
      eq(schema.projectRecoveryDecisions.projectId, input.projectId),
      eq(schema.projectRecoveryDecisions.action, 'checkpoint_resume'),
      eq(schema.projectRecoveryDecisions.checkpointId, input.checkpointId),
    ))
    .all()
  return decisions.find((decision) => (
    decision.payload.resumeApprovalId === input.resumeApprovalId
    && decision.payload.expectedApprovalVersion === input.expectedApprovalVersion
  )) ?? null
}

function isCheckpointResumeMutationDecision(decision: ProjectRecoveryDecisionRow): boolean {
  return decision.action === 'checkpoint_resume'
    && typeof decision.payload.resumeApprovalId === 'string'
    && typeof decision.payload.expectedApprovalVersion === 'number'
    && typeof decision.payload.idempotencyKey === 'string'
}

function isCheckpointResumeRestoreIntentDecision(decision: ProjectRecoveryDecisionRow): boolean {
  return decision.action === 'checkpoint_resume'
    && typeof decision.payload.restoreIdempotencyKey === 'string'
    && typeof decision.payload.restoreMutationDryRunId === 'string'
    && typeof decision.payload.restoreExecutionPlanId === 'string'
}

function isCheckpointRestoreAppliedDecision(decision: ProjectRecoveryDecisionRow): boolean {
  return decision.action === 'checkpoint_resume'
    && decision.payload.checkpointRestoreApplied === true
    && typeof decision.payload.idempotencyKey === 'string'
    && typeof decision.payload.restoreVerificationId === 'string'
}

function findCheckpointRestoreAppliedDecisionForVerification(
  decisions: ProjectRecoveryDecisionRow[],
  approvalId: string | null,
): ProjectRecoveryDecisionRow | null {
  const appliedDecisions = decisions.filter(isCheckpointRestoreAppliedDecision)
  if (!approvalId) return appliedDecisions[0] ?? null
  return appliedDecisions.find((decision) => decision.payload.resumeApprovalId === approvalId) ?? null
}

function findCheckpointResumeRestoreIntentDecisionForVerification(
  decisions: ProjectRecoveryDecisionRow[],
  approvalId: string | null,
): ProjectRecoveryDecisionRow | null {
  const restoreDecisions = decisions.filter(isCheckpointResumeRestoreIntentDecision)
  if (!approvalId) return restoreDecisions[0] ?? null
  return restoreDecisions.find((decision) => decision.payload.resumeApprovalId === approvalId) ?? null
}

function findCheckpointResumeRestoreIntentDecisionTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
  idempotencyKey: string,
): ProjectRecoveryDecisionRow | null {
  const decisions = tx
    .select()
    .from(schema.projectRecoveryDecisions)
    .where(and(
      eq(schema.projectRecoveryDecisions.projectId, projectId),
      eq(schema.projectRecoveryDecisions.action, 'checkpoint_resume'),
    ))
    .all()
  return decisions.find((decision) => decision.payload.restoreIdempotencyKey === idempotencyKey) ?? null
}

function findCheckpointResumeCheckpointRestoreDecisionTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
  idempotencyKey: string,
): ProjectRecoveryDecisionRow | null {
  const decisions = tx
    .select()
    .from(schema.projectRecoveryDecisions)
    .where(and(
      eq(schema.projectRecoveryDecisions.projectId, projectId),
      eq(schema.projectRecoveryDecisions.action, 'checkpoint_resume'),
    ))
    .all()
  return decisions.find((decision) => decision.payload.checkpointRestoreApplied === true && decision.payload.idempotencyKey === idempotencyKey) ?? null
}

function restoreMutationWriteOrder(): CheckpointResumeRestoreMutationResult['writeOrder'] {
  return [
    'verify_restore_mutation_dry_run',
    'insert_checkpoint_restore_intent_decision',
    'append_restore_intent_audit_event',
    'enqueue_restore_intent_evidence',
    'verify_restore_intent_result',
  ]
}

function checkpointRestoreWriteOrder(): CheckpointResumeCheckpointRestoreResult['writeOrder'] {
  return [
    'verify_checkpoint_restore_adapter_gate',
    'capture_pre_restore_checkpoint_reference',
    'insert_checkpoint_restore_applied_decision',
    'append_checkpoint_restore_audit_event',
    'enqueue_checkpoint_restore_projection_evidence',
    'verify_checkpoint_restore_result',
  ]
}

function runtimeResumeMutationWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeMutationResult['writeOrder'] {
  return [
    'verify_runtime_resume_dry_run',
    'append_runtime_resume_planned_audit_event',
    'enqueue_runtime_resume_planned_evidence',
    'verify_runtime_resume_planned_result',
  ]
}

function dispatchMutationWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutationResult['writeOrder'] {
  return [
    'verify_dispatch_approval_approved',
    'recheck_dispatch_dry_run',
    'append_runtime_resume_dispatch_requested_event',
    'enqueue_runtime_resume_dispatch_evidence',
    'verify_dispatch_intent_result',
  ]
}

function runnerDispatchMutationWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationResult['writeOrder'] {
  return [
    'verify_runner_dispatch_gate_ready',
    'verify_runner_dispatch_kill_switch',
    'verify_runner_dispatch_idempotency',
    'append_runner_dispatch_requested_event',
    'enqueue_runner_dispatch_requested_evidence',
    'verify_runner_dispatch_mutation_result',
  ]
}

function runnerDispatchExecutionAdapterWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapterResult['writeOrder'] {
  return [
    'verify_runner_dispatch_request_evidence',
    'verify_runner_execution_kill_switch',
    'verify_runner_execution_idempotency',
    'call_agentrunner_run',
    'append_runner_execution_started_event',
    'enqueue_runner_execution_started_evidence',
    'verify_runner_execution_adapter_result',
  ]
}

function retryExecutionAdapterWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapterResult['writeOrder'] {
  return [
    'verify_retry_execution_gate_ready',
    'verify_retry_execution_idempotency',
    'load_failed_run_context',
    'call_agentrunner_run_for_manual_retry',
    'append_retry_execution_started_event',
    'enqueue_retry_execution_started_evidence',
    'verify_retry_execution_adapter_result',
  ]
}

function checkpointRestoreIdempotencyKey(gate: CheckpointResumeCheckpointRestoreAdapterGate): string {
  return `checkpoint_restore_adapter:${gate.projectId}:${gate.checkpointId}:${gate.restoreRecoveryDecisionId}:${gate.resumeApprovalId}`
}

function checkpointRestoreRuntimeResumeIdempotencyKey(input: {
  projectId: string
  checkpointId: string
  checkpointRestoreDecisionId: string | null
  resumeApprovalId: string | null
}): string | null {
  if (!input.checkpointRestoreDecisionId || !input.resumeApprovalId) return null
  return `checkpoint_restore_runtime_resume:${input.projectId}:${input.checkpointId}:${input.checkpointRestoreDecisionId}:${input.resumeApprovalId}`
}

function checkpointRestoreRuntimeResumeEventIdempotencyKey(idempotencyKey: string): string {
  return `checkpoint.restore.runtime_resume:${idempotencyKey}`
}

function checkpointRestoreRuntimeResumeDispatchIdempotencyKey(idempotencyKey: string): string {
  return `${CHECKPOINT_RESTORE_RUNTIME_RESUME_DISPATCH_REQUESTED_EVENT}:${idempotencyKey}`
}

function checkpointRestoreRuntimeResumeRunnerDispatchIdempotencyKey(
  gate: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate,
): string {
  return [
    CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT,
    gate.projectId,
    gate.checkpointId,
    gate.checkpointRestoreDecisionId,
    gate.runtimeExecutionPlanId,
    gate.resumeApprovalId,
    gate.conversationId,
    gate.agentId,
    gate.triggerMessageId,
  ].join(':')
}

function checkpointRestoreRuntimeResumeRunnerExecutionIdempotencyKey(runnerDispatchIdempotencyKey: string): string {
  return `${CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT}:${runnerDispatchIdempotencyKey}`
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionIdempotencyKey(
  recoveryPlanId: string,
  recoveryApprovalId: string,
): string {
  return `checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan:${recoveryPlanId}:${recoveryApprovalId}`
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey(
  recoveryExecutionIdempotencyKey: string,
): string {
  return `checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:${recoveryExecutionIdempotencyKey}`
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionIdempotencyKey(
  recoveryIntentAuditEventId: string,
): string {
  return `checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:${recoveryIntentAuditEventId}`
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey(
  retryOutcomeRecoveryExecutionIdempotencyKey: string,
): string {
  return `checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_dry_run:${retryOutcomeRecoveryExecutionIdempotencyKey}`
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionIdempotencyKey(
  retryOutcomePlanId: string,
  retryOutcomeApprovalId: string,
): string {
  return `checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan:${retryOutcomePlanId}:${retryOutcomeApprovalId}`
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey(
  retryExecutionIdempotencyKey: string,
): string {
  return `checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run:${retryExecutionIdempotencyKey}`
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionStartedIdempotencyKey(
  retryExecutionIdempotencyKey: string,
): string {
  return `${CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_STARTED_EVENT}:${retryExecutionIdempotencyKey}`
}

function recoveryMutationWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationResult['writeOrder'] {
  return [
    'verify_recovery_mutation_dry_run_ready',
    'verify_recovery_mutation_idempotency',
    'append_manual_recovery_requested_event',
    'enqueue_manual_recovery_evidence',
    'verify_recovery_mutation_result',
  ]
}

function recoveryRetryMutationWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationResult['writeOrder'] {
  return [
    'verify_retry_mutation_dry_run_ready',
    'verify_retry_mutation_idempotency',
    'append_manual_retry_requested_event',
    'enqueue_manual_retry_request',
    'verify_retry_mutation_result',
  ]
}

function retryOutcomeMutationAdapterWriteOrder(): CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResult['writeOrder'] {
  return [
    'verify_retry_outcome_recovery_execution_plan_ready',
    'verify_retry_outcome_recovery_mutation_idempotency',
    'append_manual_retry_outcome_recovery_requested_event',
    'enqueue_manual_retry_outcome_recovery_evidence',
    'verify_retry_outcome_recovery_mutation_result',
  ]
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanForbiddenActions(): string[] {
  return [
    'agentrunner_retry',
    'runner_recovery_auto_retry',
    'runner_recovery_auto_requeue',
    'runner_queue_mutation',
    'task_lease_mutation',
    'worker_lease_mutation',
    'project_event_dispatch_write',
    'project_outbox_write',
    'langgraph_adapter',
    'node_retry',
    'remote_runner_execution',
  ]
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanForbiddenActions(): string[] {
  return [
    'additional_agentrunner_retry',
    'agentrunner_retry',
    'runner_recovery_auto_retry',
    'runner_recovery_auto_requeue',
    'runner_queue_mutation',
    'task_lease_mutation',
    'worker_lease_mutation',
    'project_event_dispatch_write',
    'project_outbox_write',
    'langgraph_adapter',
    'node_retry',
    'remote_runner_execution',
  ]
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterForbiddenRuntimeActions(): string[] {
  return [
    'runner_recovery_auto_retry',
    'runner_recovery_auto_requeue',
    'runner_queue_mutation',
    'task_lease_mutation',
    'worker_lease_mutation',
    'project_event_dispatch_write',
    'langgraph_adapter',
    'node_retry',
    'remote_runner_execution',
  ]
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationForbiddenRuntimeActions(): string[] {
  return [
    'agentrunner_retry',
    'runner_recovery_auto_retry',
    'runner_recovery_auto_requeue',
    'runner_queue_mutation',
    'task_lease_mutation',
    'worker_lease_mutation',
    'project_event_dispatch_write',
    'project_outbox_write',
    'langgraph_adapter',
    'node_retry',
    'remote_runner_execution',
  ]
}

function checkpointRestoreRuntimeRunnerLifecycleRecoveryRetryRunArgs(
  sourceRun: AgentRunRow,
  gate: CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate,
): {
  agentId: string
  conversationId: string
  triggerMessageId: string
  overridePrompt: string
} {
  return {
    agentId: sourceRun.agentId,
    conversationId: sourceRun.conversationId,
    triggerMessageId: sourceRun.triggerMessageId ?? '',
    overridePrompt: [
      'Retry checkpoint restore runtime runner lifecycle recovery from verified retry intent evidence.',
      `Source failed run: ${gate.runId}.`,
      `Retry mutation audit event: ${gate.retryMutationAuditEventId}.`,
      `Retry execution plan: ${gate.retryExecutionPlanId}.`,
      'Preserve original failure evidence and do not mutate queue or lease state outside AgentRunner.run.',
    ].join(' '),
  }
}

function checkpointRestoreRuntimeResumeRunnerDispatchProjectionIdempotencyKey(input: {
  projectId: string
  runnerDispatchGate: {
    agentId: string | null
    conversationId: string | null
    triggerMessageId: string | null
  }
}): string | null {
  if (
    !input.runnerDispatchGate.conversationId
    || !input.runnerDispatchGate.agentId
    || !input.runnerDispatchGate.triggerMessageId
  ) {
    return null
  }
  return [
    CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT,
    input.projectId,
    input.runnerDispatchGate.conversationId,
    input.runnerDispatchGate.agentId,
    input.runnerDispatchGate.triggerMessageId,
  ].join(':')
}

function isCheckpointRestoreRuntimeResumeRunnerDispatchEvent(event: ProjectEventRow): boolean {
  return event.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_DISPATCH_REQUESTED_EVENT
}

function isCheckpointRestoreRuntimeResumeRunnerExecutionStartedEvent(event: ProjectEventRow): boolean {
  return event.type === CHECKPOINT_RESTORE_RUNTIME_RESUME_RUNNER_EXECUTION_STARTED_EVENT
}

function readRunnerDispatchCandidateRunArgs(payload: unknown): {
  agentId: string
  conversationId: string
  triggerMessageId: string
  overridePrompt: string
} | null {
  if (!payload || typeof payload !== 'object' || !('candidateRunArgs' in payload)) return null
  const value = (payload as Record<string, unknown>).candidateRunArgs
  const parsed = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutationResultSchema.shape.candidateRunArgs.safeParse(value)
  return parsed.success ? parsed.data : null
}

async function defaultRunnerDispatchExecutor(args: {
  agentId: string
  conversationId: string
  triggerMessageId: string
  overridePrompt: string
}): Promise<{ runId: string }> {
  const { AgentRunner } = await import('@/server/agent-runner')
  const { runId } = AgentRunner.run(args)
  return { runId }
}

function restoredProjectionFromPayload(payload: unknown): CheckpointResumeCheckpointRestoreResult['restoredProjection'] {
  if (payload && typeof payload === 'object' && 'restoredProjection' in payload) {
    const value = (payload as Record<string, unknown>).restoredProjection
    const parsed = CheckpointResumeCheckpointRestoreResultSchema.shape.restoredProjection.safeParse(value)
    if (parsed.success) return parsed.data
  }
  return {
    projectStatus: null,
    projectVersion: null,
    latestEventOrdinal: null,
    taskCounts: {},
    pendingApprovalIds: [],
    failedTaskIds: [],
    expiredLeaseTaskIds: [],
  }
}

function stringPayload(payload: unknown, key: string): string | null {
  if (!payload || typeof payload !== 'object' || !(key in payload)) return null
  const value = (payload as Record<string, unknown>)[key]
  return typeof value === 'string' && value ? value : null
}

function numberPayload(payload: unknown, key: string): number | null {
  if (!payload || typeof payload !== 'object' || !(key in payload)) return null
  const value = (payload as Record<string, unknown>)[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readPayloadStringArray(payload: unknown, key: string): string[] {
  if (!payload || typeof payload !== 'object' || !(key in payload)) return []
  const value = (payload as Record<string, unknown>)[key]
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && Boolean(item)) : []
}

function mutationForbiddenRuntimeActions(): string[] {
  return [
    'checkpoint_restore',
    'langgraph_adapter',
    'agentrunner_dispatch',
    'node_retry',
    'lease_release',
    'queue_mutation',
    'task_mutation',
    'remote_runner_execution',
    'desktop_automation',
  ]
}

function checkpointRestoreForbiddenRuntimeActions(): string[] {
  return [
    'agentrunner_dispatch',
    'node_retry',
    'lease_release',
    'queue_mutation',
    'task_mutation',
    'langgraph_adapter',
    'remote_runner_execution',
    'desktop_automation',
  ]
}

function checkpointRestoreRuntimeForbiddenRuntimeActions(): string[] {
  return checkpointRestoreForbiddenRuntimeActions()
}

function checkpointRestoreRuntimeDispatchForbiddenRuntimeActions(): string[] {
  return [
    'agentrunner_dispatch',
    'runner_queue_mutation',
    'task_lease_mutation',
    'worker_lease_mutation',
    'langgraph_adapter',
    'node_retry',
    'remote_runner_execution',
    'desktop_automation',
  ]
}

function checkpointRestoreRuntimeRunnerDispatchMutationForbiddenRuntimeActions(): string[] {
  return [
    'agentrunner_run_call',
    'bullmq_agent_run_enqueue',
    'native_dispatch_queue_enqueue',
    'task_lease_mutation',
    'worker_lease_mutation',
    'langgraph_adapter',
    'node_retry',
    'remote_runner_execution',
    'desktop_automation',
  ]
}

function checkpointRestoreRuntimeRunnerDispatchExecutionForbiddenRuntimeActions(): string[] {
  return [
    'bullmq_agent_run_enqueue',
    'native_dispatch_queue_enqueue',
    'task_lease_mutation',
    'worker_lease_mutation',
    'langgraph_adapter',
    'node_retry',
    'remote_runner_execution',
    'desktop_automation',
  ]
}

function nodeId(projectId: string, name: string): string {
  return `graph:${projectId}:${name}`
}

function taskNodeId(projectId: string, taskId: string): string {
  return `graph:${projectId}:task:${taskId}`
}

function approvalNodeId(projectId: string, approvalId: string): string {
  return `graph:${projectId}:approval:${approvalId}`
}

function checkpointNodeId(projectId: string, checkpointId: string): string {
  return `graph:${projectId}:checkpoint:${checkpointId}`
}

function edgeId(projectId: string, from: string, to: string): string {
  return `edge:${projectId}:${from}:${to}`
}

