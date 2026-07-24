import { and, asc, desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type {
  ProjectApprovalRow,
  ProjectCheckpointRow,
  ProjectEventOutboxRow,
  ProjectEventRow,
  ProjectRow,
  ProjectRecoveryDecisionRow,
  ProjectTaskDependencyRow,
  ProjectTaskRow,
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
  CheckpointResumeAdapterSpike,
  CheckpointResumeDecisionSchemaGate,
  CheckpointResumeExecutionDryRun,
  CheckpointResumeMutationResult,
  CheckpointResumePostMutationVerification,
  CheckpointResumeRestoreReadiness,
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
  CheckpointResumeAdapterSpikeSchema,
  CheckpointResumeDecisionSchemaGateSchema,
  CheckpointResumeExecutionDryRunSchema,
  CheckpointResumeMutationResultSchema,
  CheckpointResumePostMutationVerificationSchema,
  CheckpointResumeRestoreReadinessSchema,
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
const CHECKPOINT_RESUME_EXECUTED_EVENT = 'checkpoint.resume.executed'
const CHECKPOINT_RESUME_RESTORE_INTENT_RECORDED_EVENT = 'checkpoint.resume.restore.intent_recorded'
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

  const [tasks, approvals, checkpoints, recoveryDecisions, projectEvents, projectOutbox] = await Promise.all([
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
  ])
  const savedDrafts = groupSavedDraftEvents(projectEvents).get(projectId) ?? []
  const taskIds = tasks.map((task) => task.id)
  const dependencies = taskIds.length > 0
    ? await db.query.projectTaskDependencies.findMany({
        where: inArray(schema.projectTaskDependencies.taskId, taskIds),
      })
    : []

  return projectToGraph({ project, tasks, dependencies, approvals, checkpoints, recoveryDecisions, projectEvents, projectOutbox, savedDrafts })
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

function restoreMutationWriteOrder(): CheckpointResumeRestoreMutationResult['writeOrder'] {
  return [
    'verify_restore_mutation_dry_run',
    'insert_checkpoint_restore_intent_decision',
    'append_restore_intent_audit_event',
    'enqueue_restore_intent_evidence',
    'verify_restore_intent_result',
  ]
}

function stringPayload(payload: unknown, key: string): string | null {
  if (!payload || typeof payload !== 'object' || !(key in payload)) return null
  const value = (payload as Record<string, unknown>)[key]
  return typeof value === 'string' && value ? value : null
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
