import { eq } from 'drizzle-orm'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProjectApproval, resolveProjectApproval } from '@/server/paac-approval-service'
import { createProjectTask } from '@/server/paac-task-service'
import { createProject } from '@/server/project-service'
import { createProjectCheckpoint } from '@/server/project-recovery-service'
import { GraphRuntimeGateSnapshotSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  compileApprovedGraphDraft,
  executeCheckpointResumeMutation,
  executeCheckpointResumeCheckpointRestore,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan,
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval,
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification,
  executeCheckpointResumeRestoreMutation,
  getCheckpointResumeCheckpointRestorePostAdapterVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate,
  getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate,
  getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness,
  getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification,
  getCheckpointResumeCheckpointRestoreAdapterGate,
  getCheckpointResumeDecisionSchemaGate,
  getCheckpointResumeAdapterSpike,
  getCheckpointResumeExecutionDryRun,
  getCheckpointResumePostMutationVerification,
  getCheckpointResumeRestoreReadiness,
  getCheckpointResumeRestoreExecutionPlan,
  getCheckpointResumeRestoreMutationDryRun,
  getCheckpointResumeRestorePostMutationVerification,
  getCheckpointResumeWritePlan,
  getCheckpointReplayExecutionCandidate,
  getCheckpointReplayResumeExecutionGate,
  getGraphRuntimeGateSnapshot,
  previewCheckpointReplay,
  previewCheckpointReplayDryRun,
  requestCheckpointReplayApproval,
  requestCheckpointReplayResumeApproval,
  requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval,
  requestGraphDraftReview,
  saveGraphDraft,
} from './graph-runtime-gate-service'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  vi.resetAllMocks()
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('graph-runtime-gate-service', () => {
  it('projects project task DAG, human gates, and checkpoints without creating runtime state', async () => {
    const project = await createProject({ name: 'Graph gate', goal: 'Project graph draft' })
    const planTask = await createProjectTask({ projectId: project.id, title: 'Plan work', kind: 'planning' })
    const implementTask = await createProjectTask({
      projectId: project.id,
      title: 'Implement work',
      kind: 'implementation',
      dependsOnTaskIds: [planTask.id],
    })
    const approval = await createProjectApproval({
      projectId: project.id,
      taskId: implementTask.id,
      riskLevel: 'medium',
      request: {
        kind: 'graph_runtime_gate',
        action: 'review_graph_draft',
      },
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Graph draft checkpoint',
      summary: 'Graph state can be reviewed.',
      createdBy: 'operator',
    })

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())

    expect(snapshot.summary).toMatchObject({
      graphs: 1,
      waitingHuman: 1,
      checkpoints: 1,
      savedDrafts: 0,
      draftReviews: 0,
      runtimePlanCompileReady: 0,
      runtimePlanCompileBlocked: 1,
      checkpointReplayPreviewReady: 0,
      checkpointReplayPreviewBlocked: 1,
      checkpointReplayApprovalRequested: 0,
      checkpointReplayApprovalApproved: 0,
      checkpointReplayApprovalBlocked: 1,
      checkpointReplayExecutionCandidateReady: 0,
      checkpointReplayExecutionCandidateBlocked: 0,
      checkpointReplayDryRunReady: 0,
      checkpointReplayDryRunBlocked: 1,
      checkpointReplayResumeApprovalRequested: 0,
      checkpointReplayResumeApprovalApproved: 0,
      checkpointReplayResumeApprovalBlocked: 1,
    })

    const graph = snapshot.graphs[0]
    expect(graph).toMatchObject({
      projectId: project.id,
      status: 'waiting_human',
      rootTaskId: planTask.id,
      checkpointId: checkpoint.id,
    })
    expect(graph.executorNodes).toHaveLength(2)
    expect(graph.humanGateNodes).toEqual([`graph:${project.id}:approval:${approval.id}`])
    expect(graph.nodes.map((node) => node.nodeType)).toEqual([
      'planner',
      'tool_router',
      'executor',
      'executor',
      'human_gate',
      'checkpoint',
    ])
    expect(graph.edges.map((edge) => edge.edgeType)).toContain('dependency')
    expect(graph.edges.map((edge) => edge.edgeType)).toContain('task_to_human_gate')
  })

  it('returns an empty snapshot when no projects exist', async () => {
    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())

    expect(snapshot.summary).toEqual({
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
    })
    expect(snapshot.graphs).toEqual([])
  })

  it('saves a graph draft as an append-only project event', async () => {
    const project = await createProject({ name: 'Persistent graph gate', goal: 'Save graph draft as event evidence' })
    await createProjectTask({ projectId: project.id, title: 'Draft graph task', kind: 'planning' })

    const draft = await saveGraphDraft({
      projectId: project.id,
      savedBy: 'operator',
      reason: 'Freeze graph draft before runtime work.',
    })

    expect(draft).toMatchObject({
      projectId: project.id,
      graphId: `graph_${project.id}`,
      graphVersion: 1,
      savedBy: 'operator',
      reason: 'Freeze graph draft before runtime work.',
    })
    expect(draft.sourceEventId).toMatch(/^pevt_/)
    expect(draft.graph.savedDraftCount).toBe(0)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary.savedDrafts).toBe(1)
    expect(snapshot.graphs[0]).toMatchObject({
      projectId: project.id,
      savedDraftCount: 1,
      latestSavedDraftEventId: draft.sourceEventId,
      latestSavedAt: draft.savedAt,
    })
  })

  it('requests a human review approval for the latest saved graph draft', async () => {
    const project = await createProject({ name: 'Review graph gate', goal: 'Review saved graph draft' })
    await createProjectTask({ projectId: project.id, title: 'Draft review task', kind: 'planning' })
    const draft = await saveGraphDraft({
      projectId: project.id,
      savedBy: 'operator',
      reason: 'Freeze graph draft before review.',
    })

    const result = await requestGraphDraftReview({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Review saved graph draft.',
    })

    expect(result.created).toBe(true)
    expect(result.review).toMatchObject({
      projectId: project.id,
      graphDraftEventId: draft.sourceEventId,
      graphId: draft.graphId,
      graphVersion: 1,
      approvalStatus: 'REQUESTED',
      requestedBy: 'operator',
      reason: 'Review saved graph draft.',
    })

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary.draftReviews).toBe(1)
    expect(snapshot.graphs[0]).toMatchObject({
      projectId: project.id,
      draftReviewCount: 1,
      latestDraftReviewApprovalId: result.review.approvalId,
      latestDraftReviewStatus: 'REQUESTED',
      runtimePlanCompileStatus: 'blocked',
    })
  })

  it('returns an existing graph draft review approval for the same saved draft', async () => {
    const project = await createProject({ name: 'Idempotent review gate', goal: 'Avoid duplicate draft reviews' })
    await createProjectTask({ projectId: project.id, title: 'Draft task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })

    const first = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    const second = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.review.approvalId).toBe(first.review.approvalId)
  })

  it('rejects draft review requests when no saved draft exists', async () => {
    const project = await createProject({ name: 'Missing draft review gate', goal: 'Reject missing saved draft review' })
    await createProjectTask({ projectId: project.id, title: 'Unsaved graph task', kind: 'planning' })

    await expect(requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' }))
      .rejects.toMatchObject({ code: 'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND' })
  })

  it('compiles an approved saved graph draft without writing project records', async () => {
    const project = await createProject({ name: 'Compile graph gate', goal: 'Compile approved graph draft' })
    await createProjectTask({ projectId: project.id, title: 'Compile plan task', kind: 'planning' })
    const draft = await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Draft shape approved for static compile.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')

    const compile = await compileApprovedGraphDraft({ projectId: project.id })

    expect(compile).toMatchObject({
      projectId: project.id,
      graphDraftEventId: draft.sourceEventId,
      approvalId: review.review.approvalId,
      status: 'ready',
      nodeCount: 3,
      plan: {
        entryNodeId: `graph:${project.id}:planner`,
        executionPolicy: 'compile_only_no_execution',
      },
    })
    expect(compile.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary.runtimePlanCompileReady).toBe(1)
    expect(snapshot.graphs[0]).toMatchObject({
      runtimePlanCompileStatus: 'ready',
      runtimePlanCompileIssueCount: 0,
      runtimePlanCompileApprovalId: review.review.approvalId,
    })
  })

  it('blocks runtime plan compile until graph draft review is approved', async () => {
    const project = await createProject({ name: 'Blocked compile gate', goal: 'Require approved draft review' })
    await createProjectTask({ projectId: project.id, title: 'Blocked compile task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })

    const compile = await compileApprovedGraphDraft({ projectId: project.id, approvalId: review.review.approvalId })

    expect(compile).toMatchObject({
      projectId: project.id,
      approvalId: review.review.approvalId,
      status: 'blocked',
      plan: null,
    })
    expect(compile.checks).toContainEqual(expect.objectContaining({ id: 'approved-review-required', status: 'fail' }))
  })

  it('previews checkpoint replay without mutating project records', async () => {
    const project = await createProject({ name: 'Replay preview gate', goal: 'Preview checkpoint replay path' })
    await createProjectTask({ projectId: project.id, title: 'Replay plan task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay preview can inspect this draft.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Replay checkpoint',
      summary: 'Checkpoint for replay preview.',
      createdBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')

    const replay = await previewCheckpointReplay({ projectId: project.id })

    expect(replay).toMatchObject({
      projectId: project.id,
      checkpointId: checkpoint.id,
      checkpointLabel: 'Replay checkpoint',
      status: 'ready',
      compileStatus: 'ready',
      compileApprovalId: review.review.approvalId,
      issueCount: 0,
    })
    expect(replay.steps.map((step) => step.id)).toEqual([
      'load-checkpoint',
      'verify-event-cursor',
      'verify-runtime-plan',
      'no-state-mutation',
    ])
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary.checkpointReplayPreviewReady).toBe(1)
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointReplayPreviewStatus: 'ready',
      checkpointReplayPreviewIssueCount: 0,
      checkpointReplayPreviewCheckpointId: checkpoint.id,
      checkpointReplayApprovalStatus: 'none',
      checkpointReplayApprovalId: null,
      checkpointReplayExecutionCandidateStatus: 'none',
      checkpointReplayExecutionCandidateApprovalId: null,
      checkpointReplayDryRunStatus: 'blocked',
      checkpointReplayDryRunIssueCount: 2,
      checkpointReplayDryRunApprovalId: null,
      checkpointReplayResumeApprovalStatus: 'blocked',
      checkpointReplayResumeApprovalId: null,
    })
  })

  it('requests checkpoint replay approval without mutating runtime records', async () => {
    const project = await createProject({ name: 'Replay approval gate', goal: 'Approve replay preview only' })
    await createProjectTask({ projectId: project.id, title: 'Replay approval task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for replay approval gate.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Replay approval checkpoint',
      summary: 'Checkpoint for replay approval.',
      createdBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeCheckpoints = countRows('project_checkpoints')

    const first = await requestCheckpointReplayApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Approve preview before any future replay execution.',
    })
    const second = await requestCheckpointReplayApproval({
      projectId: project.id,
      requestedBy: 'operator',
      checkpointId: checkpoint.id,
    })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.approval.approvalId).toBe(first.approval.approvalId)
    expect(first.approval).toMatchObject({
      projectId: project.id,
      approvalStatus: 'REQUESTED',
      approvalVersion: 1,
      checkpointId: checkpoint.id,
      checkpointReplayPreviewId: `cpr_${checkpoint.id}`,
      compileApprovalId: review.review.approvalId,
      requestedBy: 'operator',
      reason: 'Approve preview before any future replay execution.',
    })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_approvals')).toBe(2)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointReplayApprovalRequested: 1,
      checkpointReplayApprovalApproved: 0,
      checkpointReplayApprovalBlocked: 0,
      checkpointReplayExecutionCandidateReady: 0,
      checkpointReplayExecutionCandidateBlocked: 1,
      checkpointReplayDryRunReady: 0,
      checkpointReplayDryRunBlocked: 1,
      checkpointReplayResumeApprovalRequested: 0,
      checkpointReplayResumeApprovalApproved: 0,
      checkpointReplayResumeApprovalBlocked: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointReplayApprovalStatus: 'requested',
      checkpointReplayApprovalId: first.approval.approvalId,
      checkpointReplayExecutionCandidateStatus: 'blocked',
      checkpointReplayExecutionCandidateApprovalId: first.approval.approvalId,
      checkpointReplayDryRunStatus: 'blocked',
      checkpointReplayDryRunApprovalId: first.approval.approvalId,
      checkpointReplayResumeApprovalStatus: 'blocked',
      checkpointReplayResumeApprovalId: null,
    })
  })

  it('projects approved checkpoint replay approval as a ready execution candidate without writes', async () => {
    const project = await createProject({ name: 'Replay execution candidate', goal: 'Project approved replay approval' })
    await createProjectTask({ projectId: project.id, title: 'Replay candidate task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for candidate projection.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Replay execution checkpoint',
      summary: 'Checkpoint for execution candidate.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay preview approved for candidate projection.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const candidate = await getCheckpointReplayExecutionCandidate({ projectId: project.id })

    expect(candidate).toMatchObject({
      projectId: project.id,
      approvalId: replayApproval.approval.approvalId,
      approvalStatus: 'APPROVED',
      approvalVersion: 2,
      checkpointId: checkpoint.id,
      compileApprovalId: review.review.approvalId,
      status: 'ready',
      canExecute: true,
      blockedReason: null,
      targetAction: 'checkpoint_resume',
      targetEndpoint: null,
      executionPolicy: 'candidate_only_no_execution',
    })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointReplayExecutionCandidateReady: 1,
      checkpointReplayExecutionCandidateBlocked: 0,
      checkpointReplayDryRunReady: 1,
      checkpointReplayDryRunBlocked: 0,
      checkpointReplayResumeApprovalRequested: 0,
      checkpointReplayResumeApprovalApproved: 0,
      checkpointReplayResumeApprovalBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointReplayExecutionCandidateStatus: 'ready',
      checkpointReplayExecutionCandidateApprovalId: replayApproval.approval.approvalId,
      checkpointReplayDryRunStatus: 'ready',
      checkpointReplayDryRunIssueCount: 0,
      checkpointReplayDryRunApprovalId: replayApproval.approval.approvalId,
      checkpointReplayResumeApprovalStatus: 'none',
      checkpointReplayResumeApprovalId: null,
    })
  })

  it('requests checkpoint replay resume approval without executing resume', async () => {
    const project = await createProject({ name: 'Replay resume approval gate', goal: 'Approve future resume only' })
    await createProjectTask({ projectId: project.id, title: 'Replay resume approval task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for resume approval.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Replay resume approval checkpoint',
      summary: 'Checkpoint for resume approval.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay preview approved for resume approval.',
    })
    const dryRun = await previewCheckpointReplayDryRun({ projectId: project.id })
    const beforeEvents = countRows('project_events')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const first = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Authorize future checkpoint resume after dry-run.',
    })
    const second = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: replayApproval.approval.approvalId,
    })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.approval.approvalId).toBe(first.approval.approvalId)
    expect(first.approval).toMatchObject({
      projectId: project.id,
      approvalStatus: 'REQUESTED',
      approvalVersion: 1,
      checkpointReplayDryRunId: dryRun.id,
      checkpointReplayCandidateId: dryRun.candidateId,
      candidateApprovalId: replayApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      requestedBy: 'operator',
      reason: 'Authorize future checkpoint resume after dry-run.',
    })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_approvals')).toBe(3)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointReplayResumeApprovalRequested: 1,
      checkpointReplayResumeApprovalApproved: 0,
      checkpointReplayResumeApprovalBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointReplayResumeApprovalStatus: 'requested',
      checkpointReplayResumeApprovalId: first.approval.approvalId,
    })
  })

  it('does not create checkpoint replay resume approval for a blocked dry-run', async () => {
    const project = await createProject({ name: 'Blocked replay resume approval', goal: 'Require ready dry-run for resume approval' })
    await createProjectTask({ projectId: project.id, title: 'Blocked resume approval task', kind: 'planning' })
    const beforeApprovals = countRows('project_approvals')

    await expect(requestCheckpointReplayResumeApproval({ projectId: project.id, requestedBy: 'operator' }))
      .rejects.toMatchObject({ code: 'GRAPH_RUNTIME_REPLAY_DRY_RUN_BLOCKED' })

    expect(countRows('project_approvals')).toBe(beforeApprovals)
  })

  it('opens replay resume execution gate only after resume approval is approved', async () => {
    const project = await createProject({ name: 'Replay resume execution gate', goal: 'Gate real resume before execution' })
    await createProjectTask({ projectId: project.id, title: 'Replay resume execution task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for resume execution gate.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Replay resume execution checkpoint',
      summary: 'Checkpoint for resume execution gate.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay approval approved for resume execution gate.',
    })
    const dryRun = await previewCheckpointReplayDryRun({ projectId: project.id })
    const resumeApproval = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Authorize execution gate review.',
    })
    const requestedGate = await getCheckpointReplayResumeExecutionGate({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })
    await resolveProjectApproval(resumeApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Resume approval approved for execution gate.',
    })
    const beforeEvents = countRows('project_events')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const gate = await getCheckpointReplayResumeExecutionGate({ projectId: project.id })

    expect(requestedGate).toMatchObject({
      status: 'blocked',
      canEnterExecutionGate: false,
      blockedReasons: ['Replay resume approval is REQUESTED, not APPROVED.'],
    })
    expect(gate).toMatchObject({
      projectId: project.id,
      status: 'ready',
      canEnterExecutionGate: true,
      resumeApprovalId: resumeApproval.approval.approvalId,
      resumeApprovalStatus: 'APPROVED',
      expectedApprovalVersion: 2,
      checkpointReplayDryRunId: dryRun.id,
      checkpointReplayCandidateId: dryRun.candidateId,
      candidateApprovalId: replayApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      targetAction: 'checkpoint_resume',
      targetEndpoint: null,
      executionPolicy: 'approved_resume_gate_no_runner_execution',
    })
    expect(gate.allowedRuntimeActions).toEqual(['operator_review_resume_gate'])
    expect(gate.forbiddenRuntimeActions).toContain('agentrunner_dispatch')
    expect(gate.forbiddenRuntimeActions).toContain('recovery_decision_write')
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointReplayResumeApprovalApproved: 1,
      checkpointReplayResumeExecutionGateReady: 1,
      checkpointReplayResumeExecutionGateBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointReplayResumeApprovalStatus: 'approved',
      checkpointReplayResumeExecutionGateStatus: 'ready',
      checkpointReplayResumeExecutionApprovalId: resumeApproval.approval.approvalId,
    })
  })

  it('returns no replay resume execution gate when resume approval is missing', async () => {
    const project = await createProject({ name: 'Missing resume execution gate', goal: 'No gate without resume approval' })
    await createProjectTask({ projectId: project.id, title: 'Missing resume gate task', kind: 'planning' })
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const gate = await getCheckpointReplayResumeExecutionGate({ projectId: project.id })

    expect(gate).toMatchObject({
      projectId: project.id,
      status: 'none',
      canEnterExecutionGate: false,
      resumeApprovalId: null,
      targetEndpoint: null,
      executionPolicy: 'approved_resume_gate_no_runner_execution',
    })
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('builds checkpoint resume adapter spike from a ready resume execution gate without mutations', async () => {
    const project = await createProject({ name: 'Checkpoint resume adapter spike', goal: 'Design minimal resume adapter boundary' })
    await createProjectTask({ projectId: project.id, title: 'Checkpoint resume adapter task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for adapter spike.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Checkpoint resume adapter checkpoint',
      summary: 'Checkpoint for adapter spike.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay approval approved for adapter spike.',
    })
    await previewCheckpointReplayDryRun({ projectId: project.id })
    const resumeApproval = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Authorize adapter spike.',
    })
    await resolveProjectApproval(resumeApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Resume approval approved for adapter spike.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const spike = await getCheckpointResumeAdapterSpike({ projectId: project.id })

    expect(spike).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      resumeApprovalId: resumeApproval.approval.approvalId,
      expectedApprovalVersion: 2,
      checkpointId: checkpoint.id,
      targetAction: 'checkpoint_resume',
      schemaDecision: {
        targetTable: 'project_recovery_decisions',
        requiredAction: 'checkpoint_resume',
        migrationRequired: true,
      },
      versionGuard: {
        approvalExpectedVersion: 2,
        singleProject: true,
        singleCheckpoint: true,
        staleVersionBehavior: 'reject',
      },
      executionPolicy: 'adapter_spike_only_no_mutation',
    })
    expect(spike.auditPlan.length).toBeGreaterThan(0)
    expect(spike.rollbackPlan.length).toBeGreaterThan(0)
    expect(spike.forbiddenRuntimeActions).toContain('agentrunner_dispatch')
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeAdapterSpikeReady: 1,
      checkpointResumeAdapterSpikeBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeAdapterSpikeStatus: 'ready',
      checkpointResumeAdapterSpikeIssueCount: 0,
    })
  })

  it('blocks checkpoint resume adapter spike until the resume execution gate is ready', async () => {
    const project = await createProject({ name: 'Blocked checkpoint resume adapter spike', goal: 'Require ready execution gate' })
    await createProjectTask({ projectId: project.id, title: 'Blocked adapter spike task', kind: 'planning' })
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const spike = await getCheckpointResumeAdapterSpike({ projectId: project.id })

    expect(spike).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      targetAction: 'checkpoint_resume',
      executionPolicy: 'adapter_spike_only_no_mutation',
    })
    expect(spike.blockedReasons).toContain('Checkpoint resume adapter spike requires an APPROVED replay resume execution gate.')
    expect(spike.issueCount).toBeGreaterThan(0)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('opens checkpoint resume decision schema gate after adapter spike is ready without writing decisions', async () => {
    const project = await createProject({ name: 'Checkpoint resume decision schema gate', goal: 'Validate future resume decision schema' })
    await createProjectTask({ projectId: project.id, title: 'Checkpoint resume schema task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for decision schema gate.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Checkpoint resume decision schema checkpoint',
      summary: 'Checkpoint for decision schema gate.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay approval approved for decision schema gate.',
    })
    await previewCheckpointReplayDryRun({ projectId: project.id })
    const resumeApproval = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Authorize schema gate.',
    })
    await resolveProjectApproval(resumeApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Resume approval approved for decision schema gate.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const gate = await getCheckpointResumeDecisionSchemaGate({ projectId: project.id })

    expect(gate).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      resumeApprovalId: resumeApproval.approval.approvalId,
      expectedApprovalVersion: 2,
      checkpointId: checkpoint.id,
      targetTable: 'project_recovery_decisions',
      targetAction: 'checkpoint_resume',
      actionSupported: true,
      executionPolicy: 'schema_gate_only_no_mutation',
    })
    expect(gate.futureWriteContract).toMatchObject({
      idempotency: 'approval_version_plus_checkpoint',
    })
    expect(gate.validationChecks.every((check) => check.status === 'pass')).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeDecisionSchemaGateReady: 1,
      checkpointResumeDecisionSchemaGateBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeDecisionSchemaGateStatus: 'ready',
      checkpointResumeDecisionSchemaGateIssueCount: 0,
    })
  })

  it('blocks checkpoint resume decision schema gate when adapter spike is blocked', async () => {
    const project = await createProject({ name: 'Blocked checkpoint resume schema gate', goal: 'Require adapter spike first' })
    await createProjectTask({ projectId: project.id, title: 'Blocked schema gate task', kind: 'planning' })
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const gate = await getCheckpointResumeDecisionSchemaGate({ projectId: project.id })

    expect(gate).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      targetTable: 'project_recovery_decisions',
      targetAction: 'checkpoint_resume',
      actionSupported: true,
      executionPolicy: 'schema_gate_only_no_mutation',
    })
    expect(gate.blockedReasons).toContain('Checkpoint resume adapter spike requires an APPROVED replay resume execution gate.')
    expect(gate.validationChecks.find((check) => check.id === 'adapter-spike-ready')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('builds checkpoint resume write plan from ready schema gate without writing runtime state', async () => {
    const project = await createProject({ name: 'Checkpoint resume write plan gate', goal: 'Plan future resume writes' })
    await createProjectTask({ projectId: project.id, title: 'Checkpoint resume write plan task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for write plan.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Checkpoint resume write plan checkpoint',
      summary: 'Checkpoint for write plan gate.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay approval approved for write plan.',
    })
    await previewCheckpointReplayDryRun({ projectId: project.id })
    const resumeApproval = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Authorize write plan.',
    })
    await resolveProjectApproval(resumeApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Resume approval approved for write plan.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const plan = await getCheckpointResumeWritePlan({ projectId: project.id })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      resumeApprovalId: resumeApproval.approval.approvalId,
      expectedApprovalVersion: 2,
      checkpointId: checkpoint.id,
      targetAction: 'checkpoint_resume',
      idempotencyKey: `checkpoint_resume:${project.id}:${checkpoint.id}:${resumeApproval.approval.approvalId}:v2`,
      decisionPlan: {
        table: 'project_recovery_decisions',
        action: 'checkpoint_resume',
        status: 'applied',
        checkpointId: checkpoint.id,
      },
      approvalExecutionPlan: {
        approvalId: resumeApproval.approval.approvalId,
        expectedVersion: 2,
        nextStatus: 'EXECUTED',
        executeAfterDecisionWrite: true,
      },
      executionPolicy: 'write_plan_only_no_mutation',
    })
    expect(plan.writeOrder).toEqual([
      'verify_approval_version',
      'insert_checkpoint_resume_decision',
      'mark_resume_approval_executed',
      'append_audit_evidence',
      'verify_resume_result',
    ])
    expect(plan.validationChecks.every((check) => check.status === 'pass')).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeWritePlanReady: 1,
      checkpointResumeWritePlanBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeWritePlanStatus: 'ready',
      checkpointResumeWritePlanIssueCount: 0,
    })
  })

  it('blocks checkpoint resume write plan when schema gate is blocked', async () => {
    const project = await createProject({ name: 'Blocked checkpoint resume write plan', goal: 'Require schema gate first' })
    await createProjectTask({ projectId: project.id, title: 'Blocked write plan task', kind: 'planning' })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const plan = await getCheckpointResumeWritePlan({ projectId: project.id })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      targetAction: 'checkpoint_resume',
      idempotencyKey: null,
      executionPolicy: 'write_plan_only_no_mutation',
    })
    expect(plan.blockedReasons).toContain('Checkpoint resume adapter spike requires an APPROVED replay resume execution gate.')
    expect(plan.validationChecks.find((check) => check.id === 'schema-gate-ready')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('builds checkpoint resume execution dry-run from a ready write plan without mutating runtime state', async () => {
    const project = await createProject({ name: 'Checkpoint resume execution dry-run', goal: 'Simulate future resume writes' })
    await createProjectTask({ projectId: project.id, title: 'Checkpoint resume execution dry-run task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for execution dry-run.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Checkpoint resume execution dry-run checkpoint',
      summary: 'Checkpoint for execution dry-run gate.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay approval approved for execution dry-run.',
    })
    await previewCheckpointReplayDryRun({ projectId: project.id })
    const resumeApproval = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Authorize execution dry-run.',
    })
    await resolveProjectApproval(resumeApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Resume approval approved for execution dry-run.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeExecutionDryRun({ projectId: project.id })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      writePlanId: `crwp_${resumeApproval.approval.approvalId}`,
      idempotencyKey: `checkpoint_resume:${project.id}:${checkpoint.id}:${resumeApproval.approval.approvalId}:v2`,
      duplicateDecisionId: null,
      resumeApprovalId: resumeApproval.approval.approvalId,
      expectedApprovalVersion: 2,
      checkpointId: checkpoint.id,
      executionPolicy: 'execution_dry_run_only_no_mutation',
    })
    expect(dryRun.validationChecks.every((check) => check.status === 'pass')).toBe(true)
    expect(dryRun.impacts.map((impact) => [impact.id, impact.status, impact.expectedWrites])).toEqual([
      ['checkpoint-resume-decision', 'simulated', 1],
      ['resume-approval-execute', 'simulated', 1],
      ['audit-evidence', 'simulated', 1],
      ['checkpoint-state', 'unchanged', 0],
      ['runner-state', 'unchanged', 0],
    ])
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeExecutionDryRunReady: 1,
      checkpointResumeExecutionDryRunBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeExecutionDryRunStatus: 'ready',
      checkpointResumeExecutionDryRunIssueCount: 0,
    })
  })

  it('blocks checkpoint resume execution dry-run when the write plan is blocked', async () => {
    const project = await createProject({ name: 'Blocked checkpoint resume execution dry-run', goal: 'Require write plan first' })
    await createProjectTask({ projectId: project.id, title: 'Blocked execution dry-run task', kind: 'planning' })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeExecutionDryRun({ projectId: project.id })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      idempotencyKey: null,
      duplicateDecisionId: null,
      executionPolicy: 'execution_dry_run_only_no_mutation',
    })
    expect(dryRun.blockedReasons).toContain('Checkpoint resume adapter spike requires an APPROVED replay resume execution gate.')
    expect(dryRun.validationChecks.find((check) => check.id === 'write-plan-ready')).toMatchObject({ status: 'fail' })
    expect(dryRun.impacts.every((impact) => impact.expectedWrites === 0)).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume execution dry-run when a matching resume decision already exists', async () => {
    const project = await createProject({ name: 'Duplicate checkpoint resume execution dry-run', goal: 'Reject duplicate resume writes' })
    await createProjectTask({ projectId: project.id, title: 'Duplicate execution dry-run task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for duplicate dry-run.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Duplicate checkpoint resume execution dry-run checkpoint',
      summary: 'Checkpoint for duplicate execution dry-run gate.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay approval approved for duplicate dry-run.',
    })
    await previewCheckpointReplayDryRun({ projectId: project.id })
    const resumeApproval = await requestCheckpointReplayResumeApproval({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Authorize duplicate dry-run.',
    })
    await resolveProjectApproval(resumeApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Resume approval approved for duplicate dry-run.',
    })
    ;(globalThis as TestGlobal).__testDb!.insert(schema.projectRecoveryDecisions).values({
      id: 'prdec_duplicate_checkpoint_resume',
      projectId: project.id,
      checkpointId: checkpoint.id,
      action: 'checkpoint_resume',
      status: 'applied',
      actorId: 'operator',
      reason: 'Existing resume decision blocks duplicate dry-run.',
      payload: {
        resumeApprovalId: resumeApproval.approval.approvalId,
        expectedApprovalVersion: 2,
        checkpointId: checkpoint.id,
        schemaGateId: `crdsg_${resumeApproval.approval.approvalId}`,
      },
      createdAt: Date.now(),
    }).run()
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeExecutionDryRun({ projectId: project.id })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      issueCount: 1,
      duplicateDecisionId: 'prdec_duplicate_checkpoint_resume',
      resumeApprovalId: resumeApproval.approval.approvalId,
      expectedApprovalVersion: 2,
      checkpointId: checkpoint.id,
    })
    expect(dryRun.validationChecks.find((check) => check.id === 'no-duplicate-resume-decision')).toMatchObject({
      status: 'fail',
    })
    expect(dryRun.blockedReasons).toContain('Matching checkpoint_resume decision already exists: prdec_duplicate_checkpoint_resume.')
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('executes checkpoint resume mutation with decision, approval execution, and audit event only', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume mutation adapter')
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const result = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
      reason: 'Execute approved checkpoint resume intent.',
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      writePlanId: `crwp_${resumeApproval.approval.approvalId}`,
      idempotencyKey: `checkpoint_resume:${project.id}:${checkpoint.id}:${resumeApproval.approval.approvalId}:v2`,
      resumeApprovalId: resumeApproval.approval.approvalId,
      approvalStatus: 'EXECUTED',
      approvalVersion: 3,
      checkpointId: checkpoint.id,
      executedWrites: 3,
      executionPolicy: 'mutation_adapter_no_runtime_resume',
    })
    expect(result.recoveryDecisionId).toMatch(/^prdv_/)
    expect(result.auditEventId).toMatch(/^pevt_/)
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'checkpoint_restore',
      'agentrunner_dispatch',
      'queue_mutation',
      'remote_runner_execution',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions + 1)

    const decision = await (globalThis as TestGlobal).__testDb!.query.projectRecoveryDecisions.findFirst({
      where: eq(schema.projectRecoveryDecisions.id, result.recoveryDecisionId),
    })
    const executedApproval = await (globalThis as TestGlobal).__testDb!.query.projectApprovals.findFirst({
      where: eq(schema.projectApprovals.id, resumeApproval.approval.approvalId),
    })
    const auditEvent = await (globalThis as TestGlobal).__testDb!.query.projectEvents.findFirst({
      where: eq(schema.projectEvents.id, result.auditEventId!),
    })
    expect(decision).toMatchObject({
      projectId: project.id,
      checkpointId: checkpoint.id,
      action: 'checkpoint_resume',
      status: 'applied',
      actorId: 'operator',
    })
    expect(decision?.payload).toMatchObject({
      resumeApprovalId: resumeApproval.approval.approvalId,
      expectedApprovalVersion: 2,
      checkpointId: checkpoint.id,
      executionDryRunId: `cred_${resumeApproval.approval.approvalId}`,
      writePlanId: `crwp_${resumeApproval.approval.approvalId}`,
    })
    expect(executedApproval).toMatchObject({ status: 'EXECUTED', version: 3, resolvedBy: 'operator' })
    expect(auditEvent).toMatchObject({
      projectId: project.id,
      type: 'checkpoint.resume.executed',
      actorType: 'user',
      actorId: 'operator',
      idempotencyKey: `checkpoint.resume.executed:${result.idempotencyKey}`,
    })

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeMutationReady: 0,
      checkpointResumeMutationBlocked: 0,
      checkpointResumeMutationExecuted: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeMutationStatus: 'executed',
      checkpointResumeMutationIssueCount: 0,
      checkpointResumeMutationDecisionId: result.recoveryDecisionId,
    })
  })

  it('returns already applied checkpoint resume mutation without duplicate writes', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume mutation duplicate')
    const first = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const second = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })

    expect(second).toMatchObject({
      status: 'already_applied',
      recoveryDecisionId: first.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      auditEventId: first.auditEventId,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('rejects checkpoint resume mutation on stale approval version without writes', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume mutation stale version')
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    await expect(executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 1,
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RESUME_MUTATION_VERSION_CONFLICT' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume mutation when execution dry-run is blocked', async () => {
    const project = await createProject({ name: 'Blocked checkpoint resume mutation', goal: 'Require dry-run first' })
    await createProjectTask({ projectId: project.id, title: 'Blocked mutation task', kind: 'planning' })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    await expect(executeCheckpointResumeMutation({
      projectId: project.id,
      expectedVersion: 1,
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('verifies checkpoint resume post-mutation evidence without mutating state', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume post mutation verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      recoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      approvalStatus: 'EXECUTED',
      approvalVersion: 3,
      auditEventId: mutation.auditEventId,
      graphProjectionStatus: 'executed',
      executionPolicy: 'post_mutation_verify_only_no_runtime_resume',
    })
    expect(verification.outboxId).toMatch(/^pobx_/)
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'checkpoint_restore',
      'agentrunner_dispatch',
      'remote_runner_execution',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumePostMutationVerifyReady: 1,
      checkpointResumePostMutationVerifyBlocked: 0,
      checkpointResumeRestoreReadinessReady: 1,
      checkpointResumeRestoreReadinessBlocked: 0,
      checkpointResumeRestoreExecutionPlanReady: 1,
      checkpointResumeRestoreExecutionPlanBlocked: 0,
      checkpointResumeRestoreMutationDryRunReady: 1,
      checkpointResumeRestoreMutationDryRunBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumePostMutationVerifyStatus: 'ready',
      checkpointResumePostMutationVerifyIssueCount: 0,
      checkpointResumePostMutationVerifyAuditEventId: mutation.auditEventId,
      checkpointResumeRestoreReadinessStatus: 'ready',
      checkpointResumeRestoreReadinessIssueCount: 0,
      checkpointResumeRestoreReadinessCheckpointId: mutation.checkpointId,
      checkpointResumeRestoreExecutionPlanStatus: 'ready',
      checkpointResumeRestoreExecutionPlanIssueCount: 0,
      checkpointResumeRestoreMutationDryRunStatus: 'ready',
      checkpointResumeRestoreMutationDryRunIssueCount: 0,
    })
  })

  it('simulates checkpoint resume restore mutation dry-run without mutating state', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume restore mutation dry-run')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeRestoreMutationDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      restoreExecutionPlanStatus: 'ready',
      recoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      idempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      duplicateEventId: null,
      executionPolicy: 'restore_mutation_dry_run_only_no_mutation',
    })
    expect(dryRun.validationChecks.every((check) => check.status === 'pass')).toBe(true)
    expect(dryRun.impacts.map((impact) => impact.id)).toEqual([
      'checkpoint-snapshot-apply',
      'project-event-cursor',
      'project-status-version',
      'audit-evidence',
      'rollback-coverage',
      'runner-state',
    ])
    expect(dryRun.impacts.find((impact) => impact.id === 'runner-state')).toMatchObject({
      status: 'unchanged',
      expectedWrites: 0,
    })
    expect(dryRun.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'checkpoint_restore',
      'agentrunner_dispatch',
      'remote_runner_execution',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore mutation dry-run when execution plan is blocked', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint resume restore mutation dry-run')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeRestoreMutationDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      restoreExecutionPlanStatus: 'blocked',
      recoveryDecisionId: null,
      checkpointId: null,
      idempotencyKey: null,
      executionPolicy: 'restore_mutation_dry_run_only_no_mutation',
    })
    expect(dryRun.blockedReasons).toEqual(expect.arrayContaining([
      expect.stringContaining('Restore execution plan'),
      'Restore mutation dry-run requires a deterministic idempotency key.',
    ]))
    expect(dryRun.impacts.every((impact) => impact.expectedWrites === 0)).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore mutation dry-run when idempotency was already used', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Duplicate checkpoint resume restore mutation dry-run')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const key = `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`
    ;(globalThis as TestGlobal).__testDb!.insert(schema.projectEvents).values({
      id: 'pevt_duplicate_restore',
      projectId: project.id,
      taskId: null,
      type: 'checkpoint.resume.restore',
      actorType: 'system',
      actorId: 'operator',
      idempotencyKey: `checkpoint.resume.restore:${key}`,
      payload: { checkpointId: checkpoint.id },
      createdAt: Date.now(),
    }).run()
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeRestoreMutationDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      status: 'blocked',
      duplicateEventId: 'pevt_duplicate_restore',
    })
    expect(dryRun.validationChecks.find((check) => check.id === 'duplicate-idempotency-absent')).toMatchObject({ status: 'fail' })
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore mutation dry-run when cursor regression is simulated', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Cursor regression checkpoint resume restore mutation dry-run')
    await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.update(schema.projectCheckpoints)
      .set({
        snapshot: {
          ...checkpoint.snapshot,
          latestEventOrdinal: 999,
        },
      })
      .where(eq(schema.projectCheckpoints.id, checkpoint.id))
      .run()
    const beforeEvents = countRows('project_events')

    const dryRun = await getCheckpointResumeRestoreMutationDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      status: 'blocked',
      cursorDelta: expect.any(Number),
    })
    expect(dryRun.cursorDelta).toBeLessThan(0)
    expect(dryRun.validationChecks.find((check) => check.id === 'event-cursor-not-regressed')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
  })

  it('records checkpoint resume restore mutation intent without restoring runtime state', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume restore mutation adapter')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const idempotencyKey = `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const result = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: idempotencyKey,
      executedBy: 'operator',
      reason: 'Record approved checkpoint restore intent.',
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      restoreMutationDryRunId: `crrmd_${mutation.recoveryDecisionId}`,
      restoreExecutionPlanId: `crrep_${mutation.recoveryDecisionId}`,
      idempotencyKey,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      executedWrites: 3,
      executionPolicy: 'restore_mutation_adapter_intent_only_no_runtime_restore',
    })
    expect(result.recoveryDecisionId).toMatch(/^prdv_/)
    expect(result.auditEventId).toMatch(/^pevt_/)
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'checkpoint_restore',
      'agentrunner_dispatch',
      'remote_runner_execution',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)

    const decision = await (globalThis as TestGlobal).__testDb!.query.projectRecoveryDecisions.findFirst({
      where: eq(schema.projectRecoveryDecisions.id, result.recoveryDecisionId),
    })
    const auditEvent = await (globalThis as TestGlobal).__testDb!.query.projectEvents.findFirst({
      where: eq(schema.projectEvents.id, result.auditEventId!),
    })
    const outbox = await (globalThis as TestGlobal).__testDb!.query.projectEventOutbox.findFirst({
      where: eq(schema.projectEventOutbox.eventId, result.auditEventId!),
    })
    expect(decision).toMatchObject({
      projectId: project.id,
      checkpointId: checkpoint.id,
      action: 'checkpoint_resume',
      status: 'applied',
      actorId: 'operator',
    })
    expect(decision?.payload).toMatchObject({
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      restoreMutationDryRunId: `crrmd_${mutation.recoveryDecisionId}`,
      restoreExecutionPlanId: `crrep_${mutation.recoveryDecisionId}`,
      restoreIdempotencyKey: idempotencyKey,
    })
    expect(auditEvent).toMatchObject({
      projectId: project.id,
      type: 'checkpoint.resume.restore.intent_recorded',
      actorType: 'user',
      actorId: 'operator',
      idempotencyKey: `checkpoint.resume.restore:${idempotencyKey}`,
    })
    expect(outbox).toMatchObject({ status: 'pending', consumerKey: 'project_replay' })

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeRestoreMutationReady: 0,
      checkpointResumeRestoreMutationBlocked: 0,
      checkpointResumeRestoreMutationExecuted: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeRestoreMutationStatus: 'executed',
      checkpointResumeRestoreMutationIssueCount: 0,
      checkpointResumeRestoreMutationAuditEventId: result.auditEventId,
    })
  })

  it('returns already applied checkpoint resume restore mutation without duplicate writes', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume restore mutation duplicate')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const idempotencyKey = `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const first = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: idempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const second = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: idempotencyKey,
      executedBy: 'operator',
    })

    expect(second).toMatchObject({
      status: 'already_applied',
      recoveryDecisionId: first.recoveryDecisionId,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      auditEventId: first.auditEventId,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('rejects checkpoint resume restore mutation when dry-run is blocked', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint resume restore mutation adapter')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    await expect(executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: 'checkpoint_restore:not-ready',
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RESTORE_MUTATION_NOT_EXECUTABLE' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('rejects checkpoint resume restore mutation on idempotency mismatch without writes', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume restore mutation conflict')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    await expect(executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:wrong`,
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RESTORE_MUTATION_IDEMPOTENCY_CONFLICT' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('verifies checkpoint resume restore post-mutation evidence without mutating state', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume restore post mutation verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeRestorePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      restoreRecoveryDecisionId: restore.recoveryDecisionId,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      restoreMutationDryRunId: restore.restoreMutationDryRunId,
      restoreExecutionPlanId: restore.restoreExecutionPlanId,
      idempotencyKey: restore.idempotencyKey,
      auditEventId: restore.auditEventId,
      graphProjectionStatus: 'executed',
      executionPolicy: 'restore_post_mutation_verify_only_no_runtime_restore',
    })
    expect(verification.outboxId).toMatch(/^pobx_/)
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'checkpoint_restore',
      'agentrunner_dispatch',
      'remote_runner_execution',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeRestorePostMutationVerifyReady: 1,
      checkpointResumeRestorePostMutationVerifyBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeRestorePostMutationVerifyStatus: 'ready',
      checkpointResumeRestorePostMutationVerifyIssueCount: 0,
      checkpointResumeRestorePostMutationVerifyAuditEventId: restore.auditEventId,
    })
  })

  it('blocks checkpoint resume restore post-mutation verification before restore intent exists', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint resume restore post mutation verify')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumeRestorePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      restoreRecoveryDecisionId: null,
      auditEventId: null,
      graphProjectionStatus: 'blocked',
      executionPolicy: 'restore_post_mutation_verify_only_no_runtime_restore',
    })
    expect(verification.blockedReasons).toEqual(expect.arrayContaining([
      'Restore intent recovery decision is required.',
      'Source checkpoint resume decision is required.',
      'Restore intent audit event is required.',
      'Restore audit event outbox row is required.',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore post-mutation verification when outbox is missing', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Missing outbox checkpoint resume restore verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.delete(schema.projectEventOutbox)
      .where(eq(schema.projectEventOutbox.eventId, restore.auditEventId!))
      .run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumeRestorePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      auditEventId: restore.auditEventId,
      outboxId: null,
    })
    expect(verification.checks.find((check) => check.id === 'restore-outbox-present')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore post-mutation verification when graph projection is not executed', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Projection mismatch checkpoint resume restore verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.delete(schema.projectEvents)
      .where(eq(schema.projectEvents.id, restore.auditEventId!))
      .run()
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumeRestorePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      auditEventId: null,
      graphProjectionStatus: 'ready',
    })
    expect(verification.checks.find((check) => check.id === 'graph-projection-executed')).toMatchObject({ status: 'fail' })
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('builds checkpoint restore adapter gate from verified restore intent without mutating state', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore adapter gate')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const gate = await getCheckpointResumeCheckpointRestoreAdapterGate({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(gate).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      restoreVerificationStatus: 'ready',
      restoreRecoveryDecisionId: restore.recoveryDecisionId,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      checkpointSnapshotAvailable: true,
      auditEventId: restore.auditEventId,
      executionPolicy: 'checkpoint_restore_adapter_gate_only_no_runner_dispatch',
    })
    expect(gate.restoredProjection).toMatchObject({
      projectStatus: 'DRAFT',
      projectVersion: 1,
    })
    expect(gate.adapterSteps).toEqual([
      'verify_restore_post_mutation_evidence',
      'read_checkpoint_snapshot',
      'derive_restored_project_projection',
      'compare_current_runtime_guards',
      'emit_checkpoint_restore_adapter_gate',
    ])
    expect(gate.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(gate.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'queue_mutation',
      'langgraph_adapter',
      'remote_runner_execution',
    ]))
    expect(gate.forbiddenRuntimeActions).not.toContain('checkpoint_restore')
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreAdapterReady: 1,
      checkpointResumeCheckpointRestoreAdapterBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreAdapterStatus: 'ready',
      checkpointResumeCheckpointRestoreAdapterIssueCount: 0,
      checkpointResumeCheckpointRestoreAdapterCheckpointId: checkpoint.id,
    })
  })

  it('executes checkpoint restore adapter as projection evidence without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore adapter execute')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const expectedIdempotencyKey = `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const result = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey,
      executedBy: 'operator',
      reason: 'Apply checkpoint restore projection.',
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      adapterGateId: `crcra_${restore.recoveryDecisionId}`,
      restoreVerificationId: `crrpv_${restore.recoveryDecisionId}`,
      checkpointId: checkpoint.id,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      preRestoreCheckpointId: checkpoint.id,
      idempotencyKey: expectedIdempotencyKey,
      executedWrites: 3,
      executionPolicy: 'checkpoint_restore_adapter_projection_only_no_runner_dispatch',
    })
    expect(result.restoreRecoveryDecisionId).toMatch(/^prdv_/)
    expect(result.auditEventId).toMatch(/^pevt_/)
    expect(result.outboxId).toMatch(/^pobx_/)
    expect(result.writeOrder).toEqual([
      'verify_checkpoint_restore_adapter_gate',
      'capture_pre_restore_checkpoint_reference',
      'insert_checkpoint_restore_applied_decision',
      'append_checkpoint_restore_audit_event',
      'enqueue_checkpoint_restore_projection_evidence',
      'verify_checkpoint_restore_result',
    ])
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'queue_mutation',
      'task_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)
  })

  it('returns already applied checkpoint restore adapter without duplicate writes', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore adapter duplicate')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const expectedIdempotencyKey = `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const first = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const second = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey,
      executedBy: 'operator',
    })

    expect(second).toMatchObject({
      status: 'already_applied',
      auditEventId: first.auditEventId,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('rejects checkpoint restore adapter when verification is blocked', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore adapter execute')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    await expect(executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: 'checkpoint_restore_adapter:not-ready',
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_CHECKPOINT_RESTORE_NOT_EXECUTABLE' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('rejects checkpoint restore adapter idempotency mismatch without writes', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore adapter conflict')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    await expect(executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:wrong:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_CHECKPOINT_RESTORE_IDEMPOTENCY_CONFLICT' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('verifies checkpoint restore adapter evidence without mutating runtime state', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore post-adapter verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestorePostAdapterVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      restoreVerificationId: applied.restoreVerificationId,
      restoreRecoveryDecisionId: restore.recoveryDecisionId,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      auditEventId: applied.auditEventId,
      outboxId: applied.outboxId,
      idempotencyKey: applied.idempotencyKey,
      executionPolicy: 'checkpoint_restore_post_adapter_verify_only_no_runner_dispatch',
    })
    expect(verification.restoredProjection).toMatchObject({
      projectStatus: 'DRAFT',
      projectVersion: 1,
    })
    expect(verification.restoredProjection?.latestEventOrdinal).not.toBeNull()
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'queue_mutation',
      'task_mutation',
      'lease_release',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestorePostAdapterVerifyReady: 1,
      checkpointResumeCheckpointRestorePostAdapterVerifyBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestorePostAdapterVerifyStatus: 'ready',
      checkpointResumeCheckpointRestorePostAdapterVerifyIssueCount: 0,
      checkpointResumeCheckpointRestorePostAdapterVerifyAuditEventId: applied.auditEventId,
    })
  })

  it('blocks checkpoint restore post-adapter verification before adapter execution', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore post-adapter blocked')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumeCheckpointRestorePostAdapterVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      checkpointRestoreDecisionId: null,
      auditEventId: null,
      outboxId: null,
      restoredProjection: null,
    })
    expect(verification.checks.find((check) => check.id === 'checkpoint-restore-decision-present')).toMatchObject({ status: 'fail' })
    expect(verification.checks.find((check) => check.id === 'checkpoint-restore-audit-event-present')).toMatchObject({ status: 'fail' })
    expect(verification.checks.find((check) => check.id === 'checkpoint-restore-outbox-present')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint restore post-adapter verification when replay outbox evidence is missing', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore post-adapter missing outbox')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.delete(schema.projectEventOutbox)
      .where(eq(schema.projectEventOutbox.eventId, applied.auditEventId!))
      .run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumeCheckpointRestorePostAdapterVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      auditEventId: applied.auditEventId,
      outboxId: null,
    })
    expect(verification.checks.find((check) => check.id === 'checkpoint-restore-outbox-present')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint restore post-adapter verification when restored projection evidence drifts', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore post-adapter projection drift')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const auditEvent = (globalThis as TestGlobal).__testDb!.select()
      .from(schema.projectEvents)
      .where(eq(schema.projectEvents.id, applied.auditEventId!))
      .get()
    expect(auditEvent).toBeTruthy()
    ;(globalThis as TestGlobal).__testDb!.update(schema.projectEvents)
      .set({
        payload: {
          ...(auditEvent!.payload as Record<string, unknown>),
          restoredProjection: {
            ...((auditEvent!.payload as Record<string, unknown>).restoredProjection as Record<string, unknown>),
            projectVersion: 999,
          },
        },
      })
      .where(eq(schema.projectEvents.id, applied.auditEventId!))
      .run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumeCheckpointRestorePostAdapterVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      auditEventId: applied.auditEventId,
    })
    expect(verification.checks.find((check) => check.id === 'restored-projection-consistent')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('builds checkpoint restore runtime resume readiness without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime readiness')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const readiness = await getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      postAdapterVerificationStatus: 'ready',
      postAdapterVerificationIssueCount: 0,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      restoreVerificationId: applied.restoreVerificationId,
      restoreRecoveryDecisionId: restore.recoveryDecisionId,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      resumeApprovalStatus: 'EXECUTED',
      checkpointId: checkpoint.id,
      auditEventId: applied.auditEventId,
      outboxId: applied.outboxId,
      idempotencyKey: applied.idempotencyKey,
      activeTaskLeaseIds: [],
      activeWorkerLeaseIds: [],
      executionPolicy: 'checkpoint_restore_runtime_resume_readiness_only_no_runner_dispatch',
    })
    expect(readiness.readinessSteps).toEqual([
      'verify_post_adapter_evidence',
      'confirm_restored_projection_cursor',
      'confirm_resume_approval_executed',
      'confirm_runner_idle',
      'confirm_runtime_still_gated',
      'emit_runtime_resume_readiness',
    ])
    expect(readiness.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(readiness.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeReadinessReady: 1,
      checkpointResumeCheckpointRestoreRuntimeReadinessBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeReadinessStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeReadinessIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeReadinessCheckpointId: checkpoint.id,
    })
  })

  it('blocks checkpoint restore runtime resume readiness before post-adapter verification is ready', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime readiness')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const readiness = await getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      status: 'blocked',
      postAdapterVerificationStatus: 'blocked',
      checkpointRestoreDecisionId: null,
      resumeApprovalStatus: null,
      restoredProjection: null,
    })
    expect(readiness.checks.find((check) => check.id === 'post-adapter-verification-ready')).toMatchObject({ status: 'fail' })
    expect(readiness.checks.find((check) => check.id === 'resume-approval-executed')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint restore runtime resume readiness when task lease is active', async () => {
    const { project, task, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Task lease checkpoint restore runtime readiness')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.update(schema.projectTasks)
      .set({ leaseOwner: 'runner_1', leaseExpiresAt: Date.now() + 60_000 })
      .where(eq(schema.projectTasks.id, task.id))
      .run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const readiness = await getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      status: 'blocked',
      activeTaskLeaseIds: [task.id],
    })
    expect(readiness.checks.find((check) => check.id === 'no-active-task-leases')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint restore runtime resume readiness when worker lease is active', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Worker lease checkpoint restore runtime readiness')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const now = Date.now()
    ;(globalThis as TestGlobal).__testDb!.insert(schema.workerNodes).values({
      id: 'wrk_runtime_ready',
      name: 'Runtime readiness worker',
      kind: 'local',
      status: 'busy',
      endpoint: null,
      cpuPercent: null,
      memoryUsedMb: null,
      memoryTotalMb: null,
      capabilities: '[]',
      currentTaskId: null,
      lastHeartbeatAt: now,
      createdAt: now,
      updatedAt: now,
    }).run()
    ;(globalThis as TestGlobal).__testDb!.insert(schema.workerLeases).values({
      id: 'wlease_runtime_ready',
      workerId: 'wrk_runtime_ready',
      taskId: 'task_runtime_ready',
      projectId: project.id,
      status: 'active',
      acquiredAt: now,
      expiresAt: now + 60_000,
      releasedAt: null,
      createdAt: now,
    }).run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const readiness = await getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      status: 'blocked',
      activeWorkerLeaseIds: ['wlease_runtime_ready'],
    })
    expect(readiness.checks.find((check) => check.id === 'no-active-worker-leases')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('builds checkpoint restore runtime resume execution plan without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime execution plan')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      runtimeReadinessStatus: 'ready',
      runtimeReadinessIssueCount: 0,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      restoreVerificationId: applied.restoreVerificationId,
      restoreRecoveryDecisionId: restore.recoveryDecisionId,
      sourceRecoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      resumeApprovalStatus: 'EXECUTED',
      checkpointId: checkpoint.id,
      auditEventId: applied.auditEventId,
      outboxId: applied.outboxId,
      idempotencyKey: `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executionPolicy: 'checkpoint_restore_runtime_resume_execution_plan_only_no_runner_dispatch',
    })
    expect(plan.touchedDomains.map((domain) => domain.id)).toEqual([
      'restored_projection',
      'runner_dispatch',
      'runner_queue',
      'task_lease',
      'langgraph_adapter',
      'audit_evidence',
    ])
    expect(plan.touchedDomains.find((domain) => domain.id === 'runner_dispatch')).toMatchObject({
      mode: 'unchanged',
      expectedWrites: 0,
    })
    expect(plan.writeOrder).toEqual([
      'verify_runtime_resume_readiness',
      'capture_runtime_resume_preflight',
      'bind_restored_projection_cursor',
      'prepare_runner_resume_request',
      'append_runtime_resume_audit_evidence',
      'verify_runtime_resume_plan',
    ])
    expect(plan.rollbackPrerequisites.length).toBeGreaterThan(0)
    expect(plan.humanConfirmationPoints.length).toBeGreaterThan(0)
    expect(plan.validationChecks.every((check) => check.status === 'pass')).toBe(true)
    expect(plan.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanReady: 1,
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeExecutionPlanIdempotencyKey: `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`,
    })
  })

  it('blocks checkpoint restore runtime resume execution plan when readiness is blocked', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime execution plan')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(plan).toMatchObject({
      status: 'blocked',
      runtimeReadinessStatus: 'blocked',
      checkpointRestoreDecisionId: null,
      idempotencyKey: null,
    })
    expect(plan.validationChecks.find((check) => check.id === 'runtime-readiness-ready')).toMatchObject({ status: 'fail' })
    expect(plan.validationChecks.find((check) => check.id === 'idempotency-key-derivable')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('simulates checkpoint restore runtime resume dry-run without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime dry-run')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      runtimeExecutionPlanStatus: 'ready',
      runtimeExecutionPlanIssueCount: 0,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      idempotencyKey: runtimeIdempotencyKey,
      duplicateEventId: null,
      executionPolicy: 'checkpoint_restore_runtime_resume_dry_run_only_no_runner_dispatch',
    })
    expect(dryRun.expectedWrites).toEqual([
      expect.objectContaining({ domain: 'runtime_resume_audit_event', count: 1 }),
      expect.objectContaining({ domain: 'runtime_resume_outbox', count: 1 }),
      expect.objectContaining({ domain: 'runner_dispatch', count: 0 }),
      expect.objectContaining({ domain: 'runner_queue', count: 0 }),
      expect.objectContaining({ domain: 'task_lease', count: 0 }),
      expect.objectContaining({ domain: 'langgraph_adapter', count: 0 }),
    ])
    expect(dryRun.simulationChecks.every((check) => check.status === 'pass')).toBe(true)
    expect(dryRun.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDryRunReady: 1,
      checkpointResumeCheckpointRestoreRuntimeDryRunBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDryRunStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeDryRunIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeDryRunIdempotencyKey: runtimeIdempotencyKey,
    })
  })

  it('blocks checkpoint restore runtime resume dry-run when execution plan is blocked', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime dry-run')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      status: 'blocked',
      runtimeExecutionPlanStatus: 'blocked',
      checkpointRestoreDecisionId: null,
      idempotencyKey: null,
    })
    expect(dryRun.simulationChecks.find((check) => check.id === 'runtime-execution-plan-ready')).toMatchObject({ status: 'fail' })
    expect(dryRun.simulationChecks.find((check) => check.id === 'idempotency-key-available')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint restore runtime resume dry-run when idempotency event already exists', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Duplicate checkpoint restore runtime dry-run')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    ;(globalThis as TestGlobal).__testDb!.insert(schema.projectEvents).values({
      id: 'pevt_runtime_resume_duplicate',
      projectId: project.id,
      taskId: null,
      type: 'checkpoint.restore.runtime_resume.planned',
      actorType: 'user',
      actorId: 'operator',
      idempotencyKey: `checkpoint.restore.runtime_resume:${runtimeIdempotencyKey}`,
      payload: { runtimeIdempotencyKey },
      createdAt: Date.now(),
    }).run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      status: 'blocked',
      idempotencyKey: runtimeIdempotencyKey,
      duplicateEventId: 'pevt_runtime_resume_duplicate',
    })
    expect(dryRun.simulationChecks.find((check) => check.id === 'duplicate-idempotency-absent')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('records checkpoint restore runtime resume planned evidence without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime mutation adapter')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
      reason: 'Record checkpoint restore runtime resume planned evidence.',
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      runtimeDryRunId: `crcrd_${applied.restoreRecoveryDecisionId}`,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      idempotencyKey: runtimeIdempotencyKey,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      executedWrites: 2,
      executionPolicy: 'checkpoint_restore_runtime_resume_mutation_adapter_planned_only_no_runner_dispatch',
    })
    expect(result.auditEventId).toMatch(/^pevt_/)
    expect(result.outboxId).toMatch(/^pobx_/)
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'queue_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)

    const auditEvent = await (globalThis as TestGlobal).__testDb!.query.projectEvents.findFirst({
      where: eq(schema.projectEvents.id, result.auditEventId!),
    })
    const outbox = await (globalThis as TestGlobal).__testDb!.query.projectEventOutbox.findFirst({
      where: eq(schema.projectEventOutbox.eventId, result.auditEventId!),
    })
    expect(auditEvent).toMatchObject({
      projectId: project.id,
      type: 'checkpoint.restore.runtime_resume.planned',
      actorType: 'user',
      actorId: 'operator',
      idempotencyKey: `checkpoint.restore.runtime_resume:${runtimeIdempotencyKey}`,
    })
    expect(auditEvent?.payload).toMatchObject({
      runtimeDryRunId: `crcrd_${applied.restoreRecoveryDecisionId}`,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      idempotencyKey: runtimeIdempotencyKey,
    })
    expect(outbox).toMatchObject({ status: 'pending', consumerKey: 'project_replay' })

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeMutationExecuted: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeMutationStatus: 'executed',
      checkpointResumeCheckpointRestoreRuntimeMutationIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeMutationAuditEventId: result.auditEventId,
    })
  })

  it('returns already applied checkpoint restore runtime resume planned evidence without duplicate writes', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime mutation duplicate')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const first = await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const second = await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })

    expect(second).toMatchObject({
      status: 'already_applied',
      runtimeDryRunId: first.runtimeDryRunId,
      runtimeExecutionPlanId: first.runtimeExecutionPlanId,
      idempotencyKey: runtimeIdempotencyKey,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      auditEventId: first.auditEventId,
      outboxId: null,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('rejects checkpoint restore runtime resume mutation when dry-run is blocked', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime mutation')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: 'checkpoint_restore_runtime_resume:not-ready',
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_NOT_EXECUTABLE' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('rejects checkpoint restore runtime resume mutation on idempotency mismatch without writes', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime mutation conflict')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:wrong`,
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_MUTATION_IDEMPOTENCY_CONFLICT' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('verifies checkpoint restore runtime resume planned evidence without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime post-mutation verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const planned = await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      runtimeDryRunId: `crcrd_${applied.restoreRecoveryDecisionId}`,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      idempotencyKey: runtimeIdempotencyKey,
      auditEventId: planned.auditEventId,
      outboxId: planned.outboxId,
      graphProjectionStatus: 'executed',
      executionPolicy: 'checkpoint_restore_runtime_resume_post_mutation_verify_only_no_runner_dispatch',
    })
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'queue_mutation',
      'task_mutation',
      'lease_release',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimePostMutationVerifyAuditEventId: planned.auditEventId,
    })
  })

  it('blocks checkpoint restore runtime resume post-mutation verification before planned evidence exists', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime post-mutation verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      auditEventId: null,
      outboxId: null,
      graphProjectionStatus: 'blocked',
    })
    expect(verification.checks.find((check) => check.id === 'runtime-planned-audit-event-present')).toMatchObject({ status: 'fail' })
    expect(verification.checks.find((check) => check.id === 'runtime-planned-outbox-present')).toMatchObject({ status: 'fail' })
    expect(verification.checks.find((check) => check.id === 'graph-projection-executed')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('blocks checkpoint restore runtime resume post-mutation verification when outbox evidence is missing', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Missing outbox checkpoint restore runtime verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const planned = await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!
      .delete(schema.projectEventOutbox)
      .where(eq(schema.projectEventOutbox.eventId, planned.auditEventId!))
      .run()
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      auditEventId: planned.auditEventId,
      outboxId: null,
      graphProjectionStatus: 'executed',
    })
    expect(verification.checks.find((check) => check.id === 'runtime-planned-audit-event-present')).toMatchObject({ status: 'pass' })
    expect(verification.checks.find((check) => check.id === 'runtime-planned-outbox-present')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('opens checkpoint restore runtime resume execution gate without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime execution gate')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    const planned = await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const executionGate = await getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(executionGate).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      postMutationVerificationStatus: 'ready',
      postMutationVerificationIssueCount: 0,
      runtimeDryRunId: `crcrd_${applied.restoreRecoveryDecisionId}`,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      idempotencyKey: runtimeIdempotencyKey,
      auditEventId: planned.auditEventId,
      outboxId: planned.outboxId,
      allowedRuntimeAction: 'manual_runtime_resume_gate_ready',
      executionPolicy: 'checkpoint_restore_runtime_resume_execution_gate_only_no_runner_dispatch',
    })
    expect(executionGate.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(executionGate.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'queue_mutation',
      'task_mutation',
      'lease_release',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeExecutionGateReady: 1,
      checkpointResumeCheckpointRestoreRuntimeExecutionGateBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeExecutionGateIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeExecutionGateAuditEventId: planned.auditEventId,
    })
  })

  it('blocks checkpoint restore runtime resume execution gate before planned evidence verifies', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime execution gate')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const executionGate = await getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(executionGate).toMatchObject({
      status: 'blocked',
      postMutationVerificationStatus: 'blocked',
      auditEventId: null,
      outboxId: null,
      allowedRuntimeAction: 'manual_runtime_resume_gate_ready',
    })
    expect(executionGate.checks.find((check) => check.id === 'post-mutation-verification-ready')).toMatchObject({ status: 'fail' })
    expect(executionGate.checks.find((check) => check.id === 'planned-audit-event-present')).toMatchObject({ status: 'fail' })
    expect(executionGate.checks.find((check) => check.id === 'planned-outbox-present')).toMatchObject({ status: 'fail' })
    expect(executionGate.checks.find((check) => check.id === 'manual-runtime-resume-required')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('simulates checkpoint restore runtime resume dispatch dry-run without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime dispatch dry-run')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      executionGateStatus: 'ready',
      executionGateIssueCount: 0,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      idempotencyKey: runtimeIdempotencyKey,
      dispatchIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
      duplicateDispatchEventId: null,
      activeTaskLeaseIds: [],
      activeWorkerLeaseIds: [],
      killSwitchRequired: true,
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_dry_run_only_no_runner_dispatch',
    })
    expect(dryRun.expectedEffects).toEqual([
      expect.objectContaining({ domain: 'runner_dispatch', count: 1, mode: 'simulated' }),
      expect.objectContaining({ domain: 'runner_queue', count: 1, mode: 'simulated' }),
      expect.objectContaining({ domain: 'task_lease', count: 0, mode: 'unchanged' }),
      expect.objectContaining({ domain: 'worker_lease', count: 0, mode: 'unchanged' }),
      expect.objectContaining({ domain: 'project_event', count: 1, mode: 'simulated' }),
      expect.objectContaining({ domain: 'langgraph_adapter', count: 0, mode: 'forbidden' }),
    ])
    expect(dryRun.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunReady: 1,
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalRequested: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalApproved: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus: 'none',
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalId: null,
    })
  })

  it('requests checkpoint restore runtime resume dispatch approval without dispatching runtime', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime dispatch approval')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const result = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
      reason: 'Authorize final dispatch boundary.',
    })

    expect(result.created).toBe(true)
    expect(result.approval).toMatchObject({
      projectId: project.id,
      approvalStatus: 'REQUESTED',
      dispatchDryRunId: `crcrdd_${applied.restoreRecoveryDecisionId}`,
      dispatchDryRunStatus: 'ready',
      dispatchIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      requestedBy: 'operator',
      reason: 'Authorize final dispatch boundary.',
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_approval_only_no_runner_dispatch',
    })
    expect(result.approval.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals + 1)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const existing = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    expect(existing).toMatchObject({ created: false, approval: { approvalId: result.approval.approvalId } })
    expect(countRows('project_approvals')).toBe(beforeApprovals + 1)

    let snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalRequested: 1,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalApproved: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus: 'requested',
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalId: result.approval.approvalId,
    })

    await resolveProjectApproval(result.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved for projection test.',
    })

    snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalRequested: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalApproved: 1,
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus: 'approved',
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalId: result.approval.approvalId,
    })
  })

  it('does not create checkpoint restore runtime dispatch approval for a blocked dry-run', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime dispatch approval')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeApprovals = countRows('project_approvals')
    const beforeEvents = countRows('project_events')

    await expect(requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_DRY_RUN_BLOCKED' })

    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_events')).toBe(beforeEvents)
  })

  it('executes checkpoint restore runtime dispatch mutation as intent evidence only', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime dispatch mutation')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    const dispatchIdempotencyKey = `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`
    const beforeBlockedApprovals = countRows('project_approvals')
    const beforeBlockedEvents = countRows('project_events')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: dispatchIdempotencyKey,
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_NOT_EXECUTABLE' })
    expect(countRows('project_approvals')).toBe(beforeBlockedApprovals)
    expect(countRows('project_events')).toBe(beforeBlockedEvents)

    await resolveProjectApproval(approval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved for mutation intent.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    let snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus: 'approved',
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationAuditEventId: null,
    })

    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: dispatchIdempotencyKey,
      executedBy: 'operator',
      reason: 'Request dispatch intent only.',
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      dispatchApprovalId: approval.approval.approvalId,
      dispatchApprovalStatus: 'APPROVED',
      dispatchApprovalVersion: 2,
      dispatchDryRunId: `crcrdd_${applied.restoreRecoveryDecisionId}`,
      dispatchIdempotencyKey,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      executedWrites: 2,
      killSwitchRequired: true,
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch',
    })
    expect(result.auditEventId).toMatch(/^pevt_/)
    expect(result.outboxId).toMatch(/^pobx_/)
    expect(result.writeOrder).toEqual([
      'verify_dispatch_approval_approved',
      'recheck_dispatch_dry_run',
      'append_runtime_resume_dispatch_requested_event',
      'enqueue_runtime_resume_dispatch_evidence',
      'verify_dispatch_intent_result',
    ])
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)

    const event = await (globalThis as TestGlobal).__testDb!.query.projectEvents.findFirst({
      where: eq(schema.projectEvents.id, result.auditEventId!),
    })
    expect(event).toMatchObject({
      projectId: project.id,
      type: 'checkpoint.restore.runtime_resume.dispatch_requested',
      actorType: 'user',
      actorId: 'operator',
      idempotencyKey: dispatchIdempotencyKey,
    })
    expect(event?.payload).toMatchObject({
      dispatchApprovalId: approval.approval.approvalId,
      dispatchDryRunId: `crcrdd_${applied.restoreRecoveryDecisionId}`,
      dispatchIdempotencyKey,
      killSwitchRequired: true,
      dispatchMode: 'intent_only_no_runner_dispatch',
      executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch',
    })
    const outbox = await (globalThis as TestGlobal).__testDb!.query.projectEventOutbox.findFirst({
      where: eq(schema.projectEventOutbox.eventId, result.auditEventId!),
    })
    expect(outbox).toMatchObject({ id: result.outboxId, consumerKey: 'project_replay', status: 'pending' })

    const second = await executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: dispatchIdempotencyKey,
      executedBy: 'operator',
    })
    expect(second).toMatchObject({
      status: 'already_applied',
      auditEventId: result.auditEventId,
      outboxId: null,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)

    snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationExecuted: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus: 'executed',
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeDispatchMutationAuditEventId: result.auditEventId,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyAuditEventId: result.auditEventId,
    })
  })

  it('verifies checkpoint restore runtime dispatch intent without runner dispatch', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime post dispatch verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    await resolveProjectApproval(approval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved for post-dispatch verify.',
    })
    const dispatchIdempotencyKey = `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`
    const dispatch = await executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: dispatchIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      dispatchApprovalId: approval.approval.approvalId,
      dispatchDryRunId: `crcrdd_${applied.restoreRecoveryDecisionId}`,
      dispatchIdempotencyKey,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      auditEventId: dispatch.auditEventId,
      outboxId: dispatch.outboxId,
      graphProjectionStatus: 'executed',
      executionPolicy: 'checkpoint_restore_runtime_resume_post_dispatch_verify_only_no_runner_dispatch',
    })
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_dispatch',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyAuditEventId: dispatch.auditEventId,
    })
  })

  it('blocks checkpoint restore runtime post-dispatch verification before dispatch intent exists', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime post dispatch verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    await resolveProjectApproval(approval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved but intent not written.',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumePostDispatchVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      auditEventId: null,
      outboxId: null,
      graphProjectionStatus: 'blocked',
      executionPolicy: 'checkpoint_restore_runtime_resume_post_dispatch_verify_only_no_runner_dispatch',
    })
    expect(verification.blockedReasons).toEqual(expect.arrayContaining([
      'Runtime resume dispatch requested audit event is required.',
      'Runtime resume dispatch replay outbox evidence is required.',
    ]))
    expect(verification.checks.find((check) => check.id === 'dispatch-requested-audit-event-present')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('builds checkpoint restore runtime runner dispatch gate run args without calling AgentRunner', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime runner dispatch gate')
    const runner = await bindProjectRunnerConversation(project.id)
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    await resolveProjectApproval(approval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved for runner dispatch gate.',
    })
    const dispatchIdempotencyKey = `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`
    const dispatch = await executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: dispatchIdempotencyKey,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeRuns = countRows('agent_runs')
    const beforeDispatchTasks = countRows('dispatch_tasks')
    const beforeLeases = countRows('worker_leases')

    const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(gate).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      postDispatchVerificationStatus: 'ready',
      dispatchAuditEventId: dispatch.auditEventId,
      dispatchOutboxId: dispatch.outboxId,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      conversationId: runner.conversationId,
      workspaceId: runner.workspaceId,
      triggerMessageId: runner.messageId,
      agentId: runner.agentId,
      runnerDispatchMode: 'agentrunner_run_args_ready',
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_gate_only_no_agentrunner_call',
    })
    expect(gate.candidateRunArgs).toMatchObject({
      agentId: runner.agentId,
      conversationId: runner.conversationId,
      triggerMessageId: runner.messageId,
    })
    expect(gate.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(gate.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_run_call',
      'bullmq_agent_run_enqueue',
      'native_dispatch_queue_enqueue',
      'task_lease_mutation',
      'worker_lease_mutation',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
    expect(countRows('agent_runs')).toBe(beforeRuns)
    expect(countRows('dispatch_tasks')).toBe(beforeDispatchTasks)
    expect(countRows('worker_leases')).toBe(beforeLeases)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateAgentId: runner.agentId,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateConversationId: runner.conversationId,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateTriggerMessageId: runner.messageId,
    })
  })

  it('blocks checkpoint restore runtime runner dispatch gate when run args are missing', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime runner dispatch gate')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    await resolveProjectApproval(approval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved but project is not conversation-bound.',
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeRuns = countRows('agent_runs')

    const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchGate({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(gate).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      conversationId: null,
      triggerMessageId: null,
      agentId: null,
      runnerDispatchMode: 'blocked_missing_runtime_inputs',
      candidateRunArgs: null,
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_gate_only_no_agentrunner_call',
    })
    expect(gate.blockedReasons).toEqual(expect.arrayContaining([
      'Project must be bound to a primary conversation before AgentRunner dispatch.',
      'AgentRunner dispatch requires an existing user trigger message in the project conversation.',
      'AgentRunner dispatch requires a concrete agent id from the project conversation.',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('agent_runs')).toBe(beforeRuns)
  })

  it('rejects checkpoint restore runtime dispatch mutation idempotency mismatch', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint restore runtime dispatch mutation idempotency')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    await resolveProjectApproval(approval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved for mismatch test.',
    })
    const beforeEvents = countRows('project_events')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: 'wrong-dispatch-idempotency-key',
      executedBy: 'operator',
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT' })

    expect(countRows('project_events')).toBe(beforeEvents)
  })

  it('records checkpoint restore runtime runner dispatch mutation request without calling AgentRunner', async () => {
    const { project, checkpoint, resumeApproval, runner, applied, dispatch, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner dispatch mutation')
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeRuns = countRows('agent_runs')
    const beforeDispatchTasks = countRows('dispatch_tasks')
    const beforeLeases = countRows('worker_leases')

    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
      reason: 'Record controlled runner dispatch request.',
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      runnerDispatchGateStatus: 'ready',
      runnerDispatchIdempotencyKey,
      dispatchAuditEventId: dispatch.auditEventId,
      dispatchOutboxId: dispatch.outboxId,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      conversationId: runner.conversationId,
      workspaceId: runner.workspaceId,
      triggerMessageId: runner.messageId,
      agentId: runner.agentId,
      executedWrites: 2,
      killSwitchConfirmed: true,
      runnerDispatchExecutionMode: 'record_runner_dispatch_request_only_no_agentrunner_call',
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_mutation_request_only_no_agentrunner_call',
    })
    expect(result.candidateRunArgs).toMatchObject({
      agentId: runner.agentId,
      conversationId: runner.conversationId,
      triggerMessageId: runner.messageId,
    })
    expect(result.auditEventId).toMatch(/^pevt_/)
    expect(result.outboxId).toMatch(/^pobx_/)
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_run_call',
      'bullmq_agent_run_enqueue',
      'native_dispatch_queue_enqueue',
      'task_lease_mutation',
      'worker_lease_mutation',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)
    expect(countRows('agent_runs')).toBe(beforeRuns)
    expect(countRows('dispatch_tasks')).toBe(beforeDispatchTasks)
    expect(countRows('worker_leases')).toBe(beforeLeases)

    const replay = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    expect(replay).toMatchObject({
      status: 'already_applied',
      auditEventId: result.auditEventId,
      outboxId: null,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationExecuted: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus: 'executed',
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationAuditEventId: result.auditEventId,
    })
  })

  it('rejects checkpoint restore runtime runner dispatch mutation idempotency mismatch', async () => {
    const { project, resumeApproval } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner dispatch mismatch')
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: 'wrong-runner-dispatch-idempotency-key',
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_IDEMPOTENCY_CONFLICT' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('blocks checkpoint restore runtime runner dispatch mutation when gate is not ready', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime runner dispatch mutation')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      requestedBy: 'operator',
    })
    await resolveProjectApproval(approval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Dispatch approval approved but runner dispatch gate is blocked.',
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
      projectId: project.id,
      dispatchApprovalId: approval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeRuns = countRows('agent_runs')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_dispatch_requested:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:crcrep_${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}:conv_missing:agent_missing:msg_missing`,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_MUTATION_NOT_EXECUTABLE' })

    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
    expect(countRows('agent_runs')).toBe(beforeRuns)
  })

  it('executes checkpoint restore runtime runner dispatch execution adapter through a mockable AgentRunner boundary', async () => {
    const { project, checkpoint, resumeApproval, runner, applied, dispatch, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner dispatch execution adapter')
    const request = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    const executionIdempotencyKey = `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`
    const runnerExecutor = vi.fn(async () => ({ runId: 'run_runtime_resume_1' }))
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeRuns = countRows('agent_runs')
    const beforeDispatchTasks = countRows('dispatch_tasks')
    const beforeLeases = countRows('worker_leases')

    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: executionIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      reason: 'Start controlled AgentRunner execution.',
      runnerExecutor,
    })

    expect(runnerExecutor).toHaveBeenCalledTimes(1)
    expect(runnerExecutor).toHaveBeenCalledWith({
      agentId: runner.agentId,
      conversationId: runner.conversationId,
      triggerMessageId: runner.messageId,
      overridePrompt: expect.stringContaining('Resume checkpoint restore runtime execution from verified dispatch intent.'),
    })
    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      runnerDispatchRequestAuditEventId: request.auditEventId,
      runnerDispatchRequestOutboxId: request.outboxId,
      runnerDispatchExecutionIdempotencyKey: executionIdempotencyKey,
      runnerDispatchRequestIdempotencyKey: runnerDispatchIdempotencyKey,
      checkpointRestoreDecisionId: applied.restoreRecoveryDecisionId,
      runtimeExecutionPlanId: `crcrep_${applied.restoreRecoveryDecisionId}`,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      conversationId: runner.conversationId,
      workspaceId: runner.workspaceId,
      triggerMessageId: runner.messageId,
      agentId: runner.agentId,
      runId: 'run_runtime_resume_1',
      runnerDispatchExecutionMode: 'call_agentrunner_run',
      executedWrites: 2,
      killSwitchConfirmed: true,
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_execution_adapter_agentrunner_run_only',
    })
    expect(result.auditEventId).toMatch(/^pevt_/)
    expect(result.outboxId).toMatch(/^pobx_/)
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'bullmq_agent_run_enqueue',
      'native_dispatch_queue_enqueue',
      'task_lease_mutation',
      'worker_lease_mutation',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)
    expect(countRows('agent_runs')).toBe(beforeRuns)
    expect(countRows('dispatch_tasks')).toBe(beforeDispatchTasks)
    expect(countRows('worker_leases')).toBe(beforeLeases)

    const replay = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: executionIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor,
    })
    expect(replay).toMatchObject({
      status: 'already_applied',
      runId: 'run_runtime_resume_1',
      auditEventId: result.auditEventId,
      outboxId: null,
      executedWrites: 0,
    })
    expect(runnerExecutor).toHaveBeenCalledTimes(1)
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationExecuted: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionExecuted: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus: 'executed',
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionAuditEventId: result.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionRunId: 'run_runtime_resume_1',
    })
    expect(dispatch.auditEventId).toBeTruthy()
  })

  it('rejects checkpoint restore runtime runner dispatch execution adapter idempotency mismatch before runner call', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner dispatch execution mismatch')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    const runnerExecutor = vi.fn(async () => ({ runId: 'run_should_not_start' }))
    const beforeEvents = countRows('project_events')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: 'wrong-runner-execution-idempotency-key',
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor,
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_IDEMPOTENCY_CONFLICT' })

    expect(runnerExecutor).not.toHaveBeenCalled()
    expect(countRows('project_events')).toBe(beforeEvents)
  })

  it('verifies checkpoint restore runtime runner dispatch post-execution evidence without mutations', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner dispatch post execution verify')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    const executionIdempotencyKey = `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`
    const runnerExecutor = vi.fn(async (args: { agentId: string; conversationId: string; triggerMessageId: string }) => {
      insertAgentRun({
        runId: 'run_runtime_resume_verify',
        conversationId: args.conversationId,
        agentId: args.agentId,
        triggerMessageId: args.triggerMessageId,
      })
      return { runId: 'run_runtime_resume_verify' }
    })
    const execution = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: executionIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor,
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeRuns = countRows('agent_runs')
    const beforeDispatchTasks = countRows('dispatch_tasks')
    const beforeLeases = countRows('worker_leases')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      runnerExecutionAuditEventId: execution.auditEventId,
      runnerExecutionOutboxId: execution.outboxId,
      runId: 'run_runtime_resume_verify',
      agentRunStatus: 'created',
      graphProjectionStatus: 'executed',
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_post_execution_verify_only_no_mutation',
    })
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'bullmq_agent_run_enqueue',
      'native_dispatch_queue_enqueue',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
    expect(countRows('agent_runs')).toBe(beforeRuns)
    expect(countRows('dispatch_tasks')).toBe(beforeDispatchTasks)
    expect(countRows('worker_leases')).toBe(beforeLeases)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionExecuted: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyAuditEventId: execution.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyRunId: 'run_runtime_resume_verify',
    })
  })

  it('blocks checkpoint restore runtime runner dispatch post-execution verification when agent run row is missing', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Blocked checkpoint restore runtime runner dispatch post execution verify')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async () => ({ runId: 'run_missing_row' }),
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      runId: 'run_missing_row',
      agentRunStatus: null,
    })
    expect(verification.blockedReasons).toEqual(expect.arrayContaining([
      'Agent run row is required for the recorded run id.',
      'Agent run row must match conversation, agent, and trigger message lineage.',
    ]))
    expect(verification.checks.find((check) => check.id === 'agent-run-row-present')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('verifies checkpoint restore runtime runner lifecycle completion without mutations', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle completion verify')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    const executionIdempotencyKey = `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`
    const runnerExecutor = vi.fn(async (args: { agentId: string; conversationId: string; triggerMessageId: string }) => {
      insertAgentRun({
        runId: 'run_runtime_resume_lifecycle_complete',
        conversationId: args.conversationId,
        agentId: args.agentId,
        triggerMessageId: args.triggerMessageId,
        status: 'complete',
        finishedAt: Date.now(),
      })
      insertAgentOutputMessage({
        messageId: 'msg_runtime_resume_lifecycle_output',
        conversationId: args.conversationId,
        agentId: args.agentId,
        runId: 'run_runtime_resume_lifecycle_complete',
      })
      return { runId: 'run_runtime_resume_lifecycle_complete' }
    })
    const execution = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: executionIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor,
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeRuns = countRows('agent_runs')
    const beforeMessages = countRows('messages')
    const beforeDispatchTasks = countRows('dispatch_tasks')
    const beforeLeases = countRows('worker_leases')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      runnerExecutionAuditEventId: execution.auditEventId,
      runnerExecutionOutboxId: execution.outboxId,
      runId: 'run_runtime_resume_lifecycle_complete',
      agentRunStatus: 'complete',
      lifecycleOutcome: 'complete',
      recoveryRequired: false,
      outputMessageCount: 1,
      outputArtifactCount: 0,
      graphProjectionStatus: 'ready',
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_lifecycle_completion_verify_only_no_mutation',
    })
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'bullmq_agent_run_enqueue',
      'native_dispatch_queue_enqueue',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
      'agentrunner_retry',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
    expect(countRows('agent_runs')).toBe(beforeRuns)
    expect(countRows('messages')).toBe(beforeMessages)
    expect(countRows('dispatch_tasks')).toBe(beforeDispatchTasks)
    expect(countRows('worker_leases')).toBe(beforeLeases)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunId: 'run_runtime_resume_lifecycle_complete',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunStatus: 'complete',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyOutputMessageCount: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyOutputArtifactCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRecoveryRequired: false,
    })
  })

  it('blocks checkpoint restore runtime runner lifecycle completion while agent run is not terminal', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Blocked checkpoint restore runtime runner lifecycle completion verify')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_still_running',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'running',
        })
        return { runId: 'run_runtime_resume_still_running' }
      },
    })

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      runId: 'run_runtime_resume_still_running',
      agentRunStatus: 'running',
      lifecycleOutcome: null,
      recoveryRequired: false,
    })
    expect(verification.blockedReasons).toEqual(expect.arrayContaining([
      'Agent run must reach complete, finalized, failed, aborted, or cancelled before lifecycle completion verification is ready.',
      'Agent run finishedAt timestamp is required for terminal lifecycle evidence.',
    ]))
    expect(verification.checks.find((check) => check.id === 'agent-run-terminal')).toMatchObject({ status: 'fail' })
  })

  it('verifies failed checkpoint restore runtime runner lifecycle as manual recovery required', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Failed checkpoint restore runtime runner lifecycle completion verify')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_failed_terminal',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Runner failed after tool timeout; manual recovery required.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_failed_terminal' }
      },
    })

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      runId: 'run_runtime_resume_failed_terminal',
      agentRunStatus: 'failed',
      lifecycleOutcome: 'failed',
      recoveryRequired: true,
      outputMessageCount: 0,
      outputArtifactCount: 0,
    })
    expect(verification.checks.find((check) => check.id === 'failure-recovery-entry-available')).toMatchObject({ status: 'pass' })
    expect(verification.checks.find((check) => check.id === 'no-runner-retry-during-verify')).toMatchObject({ status: 'pass' })
  })

  it('plans checkpoint restore runtime runner lifecycle success archival without mutations', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle archive plan')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_archive_plan',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'complete',
          finishedAt: Date.now(),
        })
        insertAgentOutputMessage({
          messageId: 'msg_runtime_resume_archive_plan_output',
          conversationId: args.conversationId,
          agentId: args.agentId,
          runId: 'run_runtime_resume_archive_plan',
        })
        return { runId: 'run_runtime_resume_archive_plan' }
      },
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeRuns = countRows('agent_runs')
    const beforeMessages = countRows('messages')

    const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      runId: 'run_runtime_resume_archive_plan',
      agentRunStatus: 'complete',
      lifecycleOutcome: 'complete',
      recoveryRequired: false,
      planKind: 'archive_success',
      recommendedAction: 'archive_run_evidence',
      recoveryPlanSteps: [],
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_lifecycle_recovery_plan_only_no_mutation',
    })
    expect(plan.archivePlanSteps).toEqual([
      'preserve_run_output_evidence',
      'link_messages_and_artifacts',
      'mark_resume_path_complete',
      'keep_replay_audit_readable',
    ])
    expect(plan.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
    expect(countRows('agent_runs')).toBe(beforeRuns)
    expect(countRows('messages')).toBe(beforeMessages)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanKind: 'archive_success',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanRecommendedAction: 'archive_run_evidence',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanRecoveryRequired: false,
    })
  })

  it('plans checkpoint restore runtime runner lifecycle manual recovery without retrying', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle recovery plan')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_manual_recovery_plan',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Runner failed after tool timeout; manual recovery required.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_manual_recovery_plan' }
      },
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      runId: 'run_runtime_resume_manual_recovery_plan',
      agentRunStatus: 'failed',
      lifecycleOutcome: 'failed',
      recoveryRequired: true,
      planKind: 'manual_recovery',
      recommendedAction: 'open_manual_recovery_review',
      archivePlanSteps: [],
    })
    expect(plan.recoveryPlanSteps).toEqual([
      'review_runner_error_evidence',
      'classify_failure_mode',
      'inspect_output_and_artifact_evidence',
      'prepare_operator_recovery_decision',
      'require_human_approval_before_retry',
      'no_auto_retry_from_plan',
    ])
    expect(plan.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_retry',
      'runner_recovery_auto_requeue',
    ]))
    expect(plan.checks.find((check) => check.id === 'human-approval-required-for-retry')).toMatchObject({ status: 'pass' })
    expect(plan.checks.find((check) => check.id === 'no-runner-retry-during-plan')).toMatchObject({ status: 'pass' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('requests checkpoint restore runtime runner lifecycle recovery approval without retrying runner', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle recovery approval')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_approval',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Runner failed after tool timeout; manual recovery approval required.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_recovery_approval' }
      },
    })
    const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')
    const beforeApprovals = countRows('project_approvals')

    const first = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: resumeApproval.approval.approvalId,
      reason: 'Authorize manual recovery review only.',
    })
    const second = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.approval.approvalId).toBe(first.approval.approvalId)
    expect(first.approval).toMatchObject({
      projectId: project.id,
      approvalStatus: 'REQUESTED',
      approvalVersion: 1,
      recoveryPlanId: plan.id,
      recoveryPlanStatus: 'ready',
      recoveryPlanKind: 'manual_recovery',
      lifecycleCompletionVerificationId: plan.lifecycleCompletionVerificationId,
      runId: 'run_runtime_resume_recovery_approval',
      recoveryRequired: true,
      requestedBy: 'operator',
      reason: 'Authorize manual recovery review only.',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_approval_only_no_retry',
    })
    expect(first.approval.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_retry',
      'runner_recovery_auto_requeue',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
    expect(countRows('project_approvals')).toBe(beforeApprovals + 1)

    let snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRequested: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalApproved: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus: 'requested',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalId: first.approval.approvalId,
    })

    await resolveProjectApproval(first.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Manual recovery review approved.',
    })

    snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRequested: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalApproved: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus: 'approved',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalId: first.approval.approvalId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIssueCount: 0,
    })
  })

  it('generates checkpoint restore runtime runner lifecycle recovery execution plan only after approval', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle recovery execution plan')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_execution_plan',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Runner failed before lifecycle recovery execution planning.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_recovery_execution_plan' }
      },
    })
    const recoveryApproval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: resumeApproval.approval.approvalId,
      reason: 'Approve only after review.',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const blockedPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })

    expect(blockedPlan).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryApprovalStatus: 'REQUESTED',
      recoveryPlanStatus: 'ready',
      recoveryPlanKind: 'manual_recovery',
      runId: 'run_runtime_resume_recovery_execution_plan',
      recoveryRequired: true,
      recoveryExecutionIdempotencyKey: null,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan_only_no_retry',
    })
    expect(blockedPlan.checks.find((check) => check.id === 'recovery-approval-approved')).toMatchObject({ status: 'fail' })
    expect(blockedPlan.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'project_event_dispatch_write',
      'langgraph_adapter',
    ]))

    await resolveProjectApproval(recoveryApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Manual recovery execution planning approved.',
    })

    const readyPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })

    expect(readyPlan.status).toBe('ready')
    expect(readyPlan.issueCount).toBe(0)
    expect(readyPlan.recoveryExecutionIdempotencyKey).toBe(
      `checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan:${recoveryApproval.approval.recoveryPlanId}:${recoveryApproval.approval.approvalId}`,
    )
    expect(readyPlan.plannedRecoverySteps).toEqual(expect.arrayContaining([
      'review_runner_error_evidence',
      'prepare_retry_request_for_future_gate',
      'require_separate_mutation_gate',
      'verify_no_auto_retry_from_execution_plan',
    ]))
    expect(readyPlan.writeOrder).toEqual([
      'verify_recovery_approval_approved',
      'verify_manual_recovery_plan_ready',
      'derive_recovery_execution_idempotency_key',
      'prepare_future_recovery_mutation_inputs',
      'require_separate_recovery_mutation_gate',
    ])
    expect(readyPlan.checks.find((check) => check.id === 'no-runner-retry-during-execution-plan')).toMatchObject({ status: 'pass' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIdempotencyKey: readyPlan.recoveryExecutionIdempotencyKey,
    })
  })

  it('dry-runs checkpoint restore runtime runner lifecycle recovery mutation without runtime side effects', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle recovery mutation dry-run')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_mutation_dry_run',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Runner failed before recovery mutation dry-run.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_recovery_mutation_dry_run' }
      },
    })
    const recoveryApproval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: resumeApproval.approval.approvalId,
      reason: 'Dry-run recovery mutation only.',
    })
    const requestedDryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(requestedDryRun).toMatchObject({
      status: 'blocked',
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryApprovalStatus: 'REQUESTED',
      recoveryMutationIdempotencyKey: null,
    })
    expect(requestedDryRun.checks.find((check) => check.id === 'recovery-execution-plan-ready')).toMatchObject({ status: 'fail' })

    await resolveProjectApproval(recoveryApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Manual recovery mutation dry-run approved.',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })

    expect(dryRun.status).toBe('ready')
    expect(dryRun.issueCount).toBe(0)
    expect(dryRun.recoveryMutationIdempotencyKey).toBe(
      `checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan:${recoveryApproval.approval.recoveryPlanId}:${recoveryApproval.approval.approvalId}`,
    )
    expect(dryRun.expectedEffects).toEqual(expect.arrayContaining([
      { target: 'project_events', effect: 'append_manual_recovery_requested_event', mode: 'future_mutation_only' },
      { target: 'project_event_outbox', effect: 'enqueue_manual_recovery_evidence', mode: 'future_mutation_only' },
      { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
      { target: 'project_tasks', effect: 'no_requeue', mode: 'forbidden' },
      { target: 'worker_leases', effect: 'no_lease_mutation', mode: 'forbidden' },
    ]))
    expect(dryRun.simulatedWriteOrder).toEqual([
      'verify_recovery_execution_plan_ready',
      'verify_recovery_mutation_idempotency',
      'verify_no_duplicate_recovery_mutation_event',
      'append_manual_recovery_requested_event',
      'enqueue_manual_recovery_evidence',
      'verify_recovery_mutation_dry_run_result',
    ])
    expect(dryRun.checks.find((check) => check.id === 'no-runner-retry-during-dry-run')).toMatchObject({ status: 'pass' })
    expect(dryRun.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'project_event_dispatch_write',
      'project_outbox_write',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey: dryRun.recoveryMutationIdempotencyKey,
    })
  })

  it('dry-runs checkpoint restore runtime runner lifecycle recovery retry outcome mutation after approved manual recovery planning', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle recovery retry outcome mutation dry-run')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_retry_outcome_failed_original',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Runner failed after retry outcome recovery is required.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_recovery_retry_outcome_failed_original' }
      },
    })
    const recoveryApproval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: resumeApproval.approval.approvalId,
      reason: 'Manual retry outcome recovery requires approval.',
    })
    await resolveProjectApproval(recoveryApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Manual retry outcome recovery approved.',
    })
    const recoveryDryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(recoveryDryRun.status).toBe('ready')
    const recoveryResult = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: recoveryDryRun.recoveryMutationIdempotencyKey!,
      executedBy: 'operator',
      confirmRecoveryIntent: true,
      reason: 'Record manual recovery intent before retry outcome review.',
    })
    expect(recoveryResult.status).toBe('executed')

    const recoveryVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(recoveryVerification.status).toBe('ready')

    const retryPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryPlan.status).toBe('ready')

    const retryDryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryDryRun.status).toBe('ready')
    const retryResult = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: retryDryRun.retryMutationIdempotencyKey!,
      executedBy: 'operator',
      confirmRetryIntent: true,
      reason: 'Record manual retry intent before retry execution.',
    })
    expect(retryResult.status).toBe('executed')

    const retryVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryVerification.status).toBe('ready')

    const retryExecutionGate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryExecutionGate.status).toBe('ready')

    const retryExecution = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:${retryExecutionGate.retryExecutionIdempotencyKey}`,
      executedBy: 'operator',
      confirmRetryExecution: true,
      reason: 'Start controlled retry execution before manual retry outcome review.',
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_retry_outcome_failed_retry',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Retry outcome failed after controlled retry execution.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_recovery_retry_outcome_failed_retry' }
      },
    })
    expect(retryExecution.status).toBe('executed')

    const retryPostExecutionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryPostExecutionVerification.status).toBe('ready')

    const retryLifecycleCompletionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryLifecycleCompletionVerification).toMatchObject({
      status: 'ready',
      recoveryRequired: true,
      outputMessageCount: 0,
      outputArtifactCount: 0,
    })

    const retryOutcomePlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryOutcomePlan).toMatchObject({
      status: 'ready',
      planKind: 'manual_retry_recovery',
      recommendedAction: 'open_manual_retry_recovery_review',
      recoveryRequired: true,
    })

    const retryOutcomeApproval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      requestedBy: 'operator',
      reason: 'Manual retry outcome recovery requires approval.',
    })
    await resolveProjectApproval(retryOutcomeApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Manual retry outcome recovery approved.',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const retryOutcomeRecoveryExecutionPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan({
      projectId: project.id,
      recoveryApprovalId: retryOutcomeApproval.approval.approvalId,
    })
    expect(retryOutcomeRecoveryExecutionPlan).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      issueCount: expect.any(Number),
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomePlanKind: 'blocked',
      retryOutcomeRecommendedAction: 'wait_for_retry_terminal_lifecycle',
      retryOutcomeRecoveryExecutionIdempotencyKey: expect.any(String),
    })
    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: retryOutcomeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      issueCount: expect.any(Number),
      retryOutcomeRecoveryExecutionPlanId: retryOutcomeRecoveryExecutionPlan.id,
      retryOutcomeRecoveryExecutionPlanStatus: 'blocked',
      retryOutcomeRecoveryExecutionIdempotencyKey: expect.any(String),
      retryOutcomeMutationIdempotencyKey: expect.any(String),
      duplicateRetryOutcomeMutationEventId: null,
      retryOutcomeApprovalId: retryOutcomeApproval.approval.approvalId,
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomePlanKind: 'blocked',
      retryOutcomeRecommendedAction: 'wait_for_retry_terminal_lifecycle',
      recoveryRequired: false,
    })
    expect(dryRun.expectedEffects).toEqual([])
    expect(dryRun.simulatedWriteOrder).toEqual([])
    expect(dryRun.checks.find((check) => check.id === 'retry-outcome-recovery-execution-plan-ready')).toMatchObject({ status: 'fail' })
    expect(dryRun.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunBlocked: 0,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey: expect.any(String),
    })
  })

  it('records checkpoint restore runtime runner lifecycle recovery intent without retrying runner', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Checkpoint restore runtime runner lifecycle recovery mutation adapter')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_mutation_adapter',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'failed',
          error: 'Runner failed before recovery mutation adapter.',
          finishedAt: Date.now(),
        })
        return { runId: 'run_runtime_resume_recovery_mutation_adapter' }
      },
    })
    const recoveryApproval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: resumeApproval.approval.approvalId,
      reason: 'Record manual recovery intent only.',
    })
    await resolveProjectApproval(recoveryApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Manual recovery intent approved.',
    })
    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(dryRun.status).toBe('ready')
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: dryRun.recoveryMutationIdempotencyKey!,
      executedBy: 'operator',
      confirmRecoveryIntent: true,
      reason: 'Record manual recovery intent; do not retry runner.',
    })
    const repeated = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: dryRun.recoveryMutationIdempotencyKey!,
      executedBy: 'operator',
      confirmRecoveryIntent: true,
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'executed',
      recoveryMutationDryRunId: dryRun.id,
      recoveryMutationDryRunStatus: 'ready',
      recoveryMutationIdempotencyKey: dryRun.recoveryMutationIdempotencyKey,
      recoveryExecutionPlanId: dryRun.recoveryExecutionPlanId,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryApprovalStatus: 'APPROVED',
      recoveryPlanId: recoveryApproval.approval.recoveryPlanId,
      runId: 'run_runtime_resume_recovery_mutation_adapter',
      executedWrites: 2,
      recoveryMutationMode: 'record_manual_recovery_intent_only_no_retry',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_intent_only_no_retry',
    })
    expect(result.writeOrder).toEqual([
      'verify_recovery_mutation_dry_run_ready',
      'verify_recovery_mutation_idempotency',
      'append_manual_recovery_requested_event',
      'enqueue_manual_recovery_evidence',
      'verify_recovery_mutation_result',
    ])
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'project_event_dispatch_write',
      'project_outbox_write',
      'langgraph_adapter',
    ]))
    expect(repeated).toMatchObject({
      status: 'already_applied',
      auditEventId: result.auditEventId,
      outboxId: null,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox + 1)
    const afterMutationEvents = countRows('project_events')
    const afterMutationOutbox = countRows('project_event_outbox')

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      recoveryMutationDryRunId: dryRun.id,
      recoveryMutationDryRunStatus: 'ready',
      recoveryMutationIdempotencyKey: dryRun.recoveryMutationIdempotencyKey,
      recoveryExecutionPlanId: dryRun.recoveryExecutionPlanId,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryPlanId: recoveryApproval.approval.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: 'run_runtime_resume_recovery_mutation_adapter',
      auditEventId: result.auditEventId,
      graphProjectionStatus: 'executed',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_post_mutation_verify_only_no_retry',
    })
    expect(verification.outboxId).toBe(result.outboxId)
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(afterMutationEvents)
    expect(countRows('project_event_outbox')).toBe(afterMutationOutbox)
    const retryPlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryPlan).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      postMutationVerificationId: verification.id,
      postMutationVerificationStatus: 'ready',
      recoveryMutationAuditEventId: result.auditEventId,
      recoveryMutationOutboxId: result.outboxId,
      recoveryMutationIdempotencyKey: dryRun.recoveryMutationIdempotencyKey,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryPlanId: recoveryApproval.approval.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: 'run_runtime_resume_recovery_mutation_adapter',
      targetAction: 'manual_runner_retry_execution',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan_only_no_retry',
    })
    expect(retryPlan.retryExecutionIdempotencyKey).toBe(`checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:${result.auditEventId}`)
    expect(retryPlan.retryExecutionSteps).toEqual([
      'verify_recovery_intent_evidence_ready',
      'derive_retry_execution_idempotency_key',
      'load_failed_run_context',
      'prepare_runner_retry_request',
      'require_operator_confirm_retry_execution',
      'require_separate_retry_mutation_gate',
      'preserve_original_failure_evidence',
    ])
    expect(retryPlan.writeOrder).toContain('require_separate_retry_mutation_gate')
    expect(retryPlan.humanConfirmationPoints).toEqual(expect.arrayContaining([
      'confirm_retry_reason',
      'confirm_failed_run_context',
      'confirm_no_automatic_requeue',
      'confirm_retry_mutation_gate',
    ]))
    expect(retryPlan.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(retryPlan.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(afterMutationEvents)
    expect(countRows('project_event_outbox')).toBe(afterMutationOutbox)
    const retryDryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryDryRun).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      retryExecutionPlanId: retryPlan.id,
      retryExecutionPlanStatus: 'ready',
      retryExecutionIdempotencyKey: retryPlan.retryExecutionIdempotencyKey,
      recoveryMutationAuditEventId: result.auditEventId,
      recoveryMutationOutboxId: result.outboxId,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryPlanId: recoveryApproval.approval.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: 'run_runtime_resume_recovery_mutation_adapter',
      duplicateRetryMutationEventId: null,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run_only_no_retry',
    })
    expect(retryDryRun.retryMutationIdempotencyKey).toBe(`checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run:${retryPlan.retryExecutionIdempotencyKey}`)
    expect(retryDryRun.expectedEffects).toEqual(expect.arrayContaining([
      { target: 'project_events', effect: 'append_manual_retry_requested_event', mode: 'future_mutation_only' },
      { target: 'project_event_outbox', effect: 'enqueue_manual_retry_request', mode: 'future_mutation_only' },
      { target: 'agent_runs', effect: 'prepare_retry_request', mode: 'future_mutation_only' },
      { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
      { target: 'project_tasks', effect: 'no_requeue', mode: 'forbidden' },
      { target: 'worker_leases', effect: 'no_lease_mutation', mode: 'forbidden' },
      { target: 'langgraph_adapter', effect: 'no_langgraph_call', mode: 'forbidden' },
    ]))
    expect(retryDryRun.simulatedWriteOrder).toEqual([
      'verify_retry_execution_plan_ready',
      'verify_retry_mutation_idempotency',
      'verify_no_duplicate_retry_mutation_event',
      'append_manual_retry_requested_event',
      'enqueue_manual_retry_request',
      'verify_retry_mutation_dry_run_result',
    ])
    expect(retryDryRun.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(retryDryRun.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(afterMutationEvents)
    expect(countRows('project_event_outbox')).toBe(afterMutationOutbox)
    const beforeRetryMutationEvents = countRows('project_events')
    const beforeRetryMutationOutbox = countRows('project_event_outbox')
    const retryResult = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: retryDryRun.retryMutationIdempotencyKey!,
      executedBy: 'operator',
      confirmRetryIntent: true,
      reason: 'Record manual retry intent; do not retry runner.',
    })
    const repeatedRetry = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: retryDryRun.retryMutationIdempotencyKey!,
      executedBy: 'operator',
      confirmRetryIntent: true,
    })
    expect(retryResult).toMatchObject({
      projectId: project.id,
      status: 'executed',
      retryMutationDryRunId: retryDryRun.id,
      retryMutationDryRunStatus: 'ready',
      retryMutationIdempotencyKey: retryDryRun.retryMutationIdempotencyKey,
      retryExecutionPlanId: retryDryRun.retryExecutionPlanId,
      retryExecutionIdempotencyKey: retryDryRun.retryExecutionIdempotencyKey,
      recoveryMutationAuditEventId: result.auditEventId,
      recoveryMutationOutboxId: result.outboxId,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryPlanId: recoveryApproval.approval.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: 'run_runtime_resume_recovery_mutation_adapter',
      executedWrites: 2,
      retryMutationMode: 'record_manual_retry_intent_only_no_retry',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry',
    })
    expect(retryResult.writeOrder).toEqual([
      'verify_retry_mutation_dry_run_ready',
      'verify_retry_mutation_idempotency',
      'append_manual_retry_requested_event',
      'enqueue_manual_retry_request',
      'verify_retry_mutation_result',
    ])
    expect(retryResult.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(repeatedRetry).toMatchObject({
      status: 'already_applied',
      auditEventId: retryResult.auditEventId,
      outboxId: null,
      executedWrites: 0,
    })
    expect(countRows('project_events')).toBe(beforeRetryMutationEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeRetryMutationOutbox + 1)
    const afterRetryMutationEvents = countRows('project_events')
    const afterRetryMutationOutbox = countRows('project_event_outbox')
    const retryVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryVerification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      retryMutationDryRunId: retryDryRun.id,
      retryMutationDryRunStatus: 'ready',
      retryMutationIdempotencyKey: retryDryRun.retryMutationIdempotencyKey,
      retryExecutionPlanId: retryDryRun.retryExecutionPlanId,
      retryExecutionIdempotencyKey: retryDryRun.retryExecutionIdempotencyKey,
      recoveryMutationAuditEventId: result.auditEventId,
      recoveryMutationOutboxId: result.outboxId,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryPlanId: recoveryApproval.approval.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: 'run_runtime_resume_recovery_mutation_adapter',
      auditEventId: retryResult.auditEventId,
      graphProjectionStatus: 'executed',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_mutation_verify_only_no_retry',
    })
    expect(retryVerification.outboxId).toBe(retryResult.outboxId)
    expect(retryVerification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(retryVerification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(afterRetryMutationEvents)
    expect(countRows('project_event_outbox')).toBe(afterRetryMutationOutbox)
    const retryExecutionGate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryExecutionGate).toMatchObject({
      projectId: project.id,
      status: 'ready',
      canEnterRetryExecutionGate: true,
      issueCount: 0,
      retryPostMutationVerificationId: retryVerification.id,
      retryPostMutationVerificationStatus: 'ready',
      retryMutationAuditEventId: retryResult.auditEventId,
      retryMutationOutboxId: retryResult.outboxId,
      retryMutationIdempotencyKey: retryDryRun.retryMutationIdempotencyKey,
      retryExecutionPlanId: retryDryRun.retryExecutionPlanId,
      retryExecutionIdempotencyKey: retryDryRun.retryExecutionIdempotencyKey,
      recoveryMutationAuditEventId: result.auditEventId,
      recoveryMutationOutboxId: result.outboxId,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      recoveryPlanId: recoveryApproval.approval.recoveryPlanId,
      lifecycleCompletionVerificationId: dryRun.lifecycleCompletionVerificationId,
      runId: 'run_runtime_resume_recovery_mutation_adapter',
      targetAction: 'manual_runner_retry_execution',
      targetEndpoint: '/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions',
      allowedRuntimeActions: ['operator_review_retry_execution_gate'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_gate_only_no_retry',
    })
    expect(retryExecutionGate.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(retryExecutionGate.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(afterRetryMutationEvents)
    expect(countRows('project_event_outbox')).toBe(afterRetryMutationOutbox)
    const retryExecutionStartedIdempotencyKey =
      `checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:${retryExecutionGate.retryExecutionIdempotencyKey}`
    const beforeRetryExecutionEvents = countRows('project_events')
    const beforeRetryExecutionOutbox = countRows('project_event_outbox')
    const retryExecution = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: retryExecutionStartedIdempotencyKey,
      executedBy: 'operator',
      confirmRetryExecution: true,
      reason: 'Start controlled retry execution.',
      runnerExecutor: () => ({ runId: 'run_runtime_resume_recovery_retry_execution_adapter' }),
    })
    const repeatedRetryExecution = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      expectedIdempotencyKey: retryExecutionStartedIdempotencyKey,
      executedBy: 'operator',
      confirmRetryExecution: true,
      runnerExecutor: () => ({ runId: 'run_should_not_execute_twice' }),
    })
    expect(retryExecution).toMatchObject({
      projectId: project.id,
      status: 'executed',
      retryExecutionGateId: retryExecutionGate.id,
      retryExecutionGateStatus: 'ready',
      retryExecutionIdempotencyKey: retryExecutionGate.retryExecutionIdempotencyKey,
      retryExecutionStartedIdempotencyKey,
      retryMutationAuditEventId: retryResult.auditEventId,
      retryMutationOutboxId: retryResult.outboxId,
      retryExecutionPlanId: retryDryRun.retryExecutionPlanId,
      sourceRunId: 'run_runtime_resume_recovery_mutation_adapter',
      retryRunId: 'run_runtime_resume_recovery_retry_execution_adapter',
      retryExecutionMode: 'call_agentrunner_run_for_manual_retry',
      executedWrites: 2,
      writeOrder: [
        'verify_retry_execution_gate_ready',
        'verify_retry_execution_idempotency',
        'load_failed_run_context',
        'call_agentrunner_run_for_manual_retry',
        'append_retry_execution_started_event',
        'enqueue_retry_execution_started_evidence',
        'verify_retry_execution_adapter_result',
      ],
      killSwitchConfirmed: true,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_adapter_agentrunner_run_only',
    })
    expect(retryExecution.retryRunArgs).toMatchObject({
      agentId: retryExecution.agentId,
      conversationId: retryExecution.conversationId,
      triggerMessageId: retryExecution.triggerMessageId,
    })
    expect(retryExecution.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(repeatedRetryExecution).toMatchObject({
      status: 'already_applied',
      auditEventId: retryExecution.auditEventId,
      outboxId: null,
      executedWrites: 0,
      retryRunId: retryExecution.retryRunId,
    })
    expect(countRows('project_events')).toBe(beforeRetryExecutionEvents + 1)
    expect(countRows('project_event_outbox')).toBe(beforeRetryExecutionOutbox + 1)
    insertAgentRun({
      runId: retryExecution.retryRunId,
      conversationId: retryExecution.conversationId,
      agentId: retryExecution.agentId,
      triggerMessageId: retryExecution.triggerMessageId,
      status: 'running',
    })
    const beforeRetryPostExecutionEvents = countRows('project_events')
    const beforeRetryPostExecutionOutbox = countRows('project_event_outbox')
    const retryPostExecutionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryPostExecutionVerification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      retryExecutionAuditEventId: retryExecution.auditEventId,
      retryExecutionOutboxId: retryExecution.outboxId,
      retryExecutionGateId: retryExecutionGate.id,
      retryExecutionIdempotencyKey: retryExecutionGate.retryExecutionIdempotencyKey,
      retryExecutionStartedIdempotencyKey,
      retryMutationAuditEventId: retryResult.auditEventId,
      retryMutationOutboxId: retryResult.outboxId,
      retryExecutionPlanId: retryDryRun.retryExecutionPlanId,
      sourceRunId: 'run_runtime_resume_recovery_mutation_adapter',
      retryRunId: retryExecution.retryRunId,
      conversationId: retryExecution.conversationId,
      agentId: retryExecution.agentId,
      triggerMessageId: retryExecution.triggerMessageId,
      agentRunStatus: 'running',
      graphProjectionStatus: 'executed',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_execution_verify_only_no_mutation',
    })
    expect(retryPostExecutionVerification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(retryPostExecutionVerification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeRetryPostExecutionEvents)
    expect(countRows('project_event_outbox')).toBe(beforeRetryPostExecutionOutbox)
    const retryFinishedAt = Date.now()
    ;(globalThis as TestGlobal).__testDb!.update(schema.agentRuns)
      .set({ status: 'complete', finishedAt: retryFinishedAt })
      .where(eq(schema.agentRuns.id, retryExecution.retryRunId))
      .run()
    insertAgentOutputMessage({
      messageId: 'msg_runtime_resume_recovery_retry_lifecycle_complete',
      conversationId: retryExecution.conversationId,
      agentId: retryExecution.agentId,
      runId: retryExecution.retryRunId,
    })
    const beforeRetryLifecycleCompletionEvents = countRows('project_events')
    const beforeRetryLifecycleCompletionOutbox = countRows('project_event_outbox')
    const retryLifecycleCompletionVerification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryLifecycleCompletionVerification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      retryPostExecutionVerificationId: retryPostExecutionVerification.id,
      retryPostExecutionVerificationStatus: 'ready',
      retryExecutionAuditEventId: retryExecution.auditEventId,
      retryExecutionOutboxId: retryExecution.outboxId,
      retryRunId: retryExecution.retryRunId,
      agentRunStatus: 'complete',
      runFinishedAt: retryFinishedAt,
      lifecycleOutcome: 'complete',
      recoveryRequired: false,
      outputMessageCount: 1,
      outputArtifactCount: 0,
      graphProjectionStatus: 'ready',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_lifecycle_completion_verify_only_no_mutation',
    })
    expect(retryLifecycleCompletionVerification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(retryLifecycleCompletionVerification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_recovery_auto_retry',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeRetryLifecycleCompletionEvents)
    expect(countRows('project_event_outbox')).toBe(beforeRetryLifecycleCompletionOutbox)

    const beforeRetryOutcomePlanEvents = countRows('project_events')
    const beforeRetryOutcomePlanOutbox = countRows('project_event_outbox')
    const retryOutcomePlan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(retryOutcomePlan).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      retryLifecycleCompletionVerificationId: retryLifecycleCompletionVerification.id,
      retryLifecycleCompletionVerificationStatus: 'ready',
      retryExecutionAuditEventId: retryExecution.auditEventId,
      retryExecutionOutboxId: retryExecution.outboxId,
      retryRunId: retryExecution.retryRunId,
      agentRunStatus: 'complete',
      lifecycleOutcome: 'complete',
      recoveryRequired: false,
      outputMessageCount: 1,
      outputArtifactCount: 0,
      planKind: 'archive_retry_success',
      recommendedAction: 'archive_retry_success_evidence',
      archivePlanSteps: [
        'preserve_retry_run_output_evidence',
        'link_retry_messages_and_artifacts',
        'mark_retry_recovery_path_complete',
        'keep_retry_replay_audit_readable',
      ],
      recoveryPlanSteps: [],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_plan_only_no_mutation',
    })
    expect(retryOutcomePlan.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(retryOutcomePlan.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'additional_agentrunner_retry',
      'runner_recovery_auto_retry',
      'runner_recovery_auto_requeue',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeRetryOutcomePlanEvents)
    expect(countRows('project_event_outbox')).toBe(beforeRetryOutcomePlanOutbox)
    const blockedRetryOutcomeDryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
    })
    expect(blockedRetryOutcomeDryRun).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      issueCount: expect.any(Number),
      retryOutcomeRecoveryExecutionPlanStatus: 'blocked',
      retryOutcomeMutationIdempotencyKey: null,
    })
    expect(blockedRetryOutcomeDryRun.checks.find((check) => check.id === 'retry-outcome-recovery-execution-plan-ready')).toMatchObject({ status: 'fail' })
    expect(blockedRetryOutcomeDryRun.expectedEffects).toEqual([])
    expect(blockedRetryOutcomeDryRun.simulatedWriteOrder).toEqual([])
    expect(countRows('project_events')).toBe(beforeRetryOutcomePlanEvents)
    expect(countRows('project_event_outbox')).toBe(beforeRetryOutcomePlanOutbox)
    await expect(requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval({
      projectId: project.id,
      recoveryApprovalId: recoveryApproval.approval.approvalId,
      requestedBy: 'operator',
      reason: 'Archive path should not request retry outcome approval.',
    })).rejects.toMatchObject({
      code: 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_PLAN_BLOCKED',
    })
    expect(countRows('project_events')).toBe(beforeRetryOutcomePlanEvents)
    expect(countRows('project_event_outbox')).toBe(beforeRetryOutcomePlanOutbox)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationExecuted: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunBlocked: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationExecuted: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterExecuted: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanReady: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRequested: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalApproved: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalBlocked: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanBlocked: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunReady: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunBlocked: 1,
    })
    expect(snapshot.graphs[0]).toMatchObject({
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus: 'executed',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationAuditEventId: result.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyAuditEventId: result.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIdempotencyKey: retryPlan.retryExecutionIdempotencyKey,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus: 'blocked',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIssueCount: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey: retryDryRun.retryMutationIdempotencyKey,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus: 'executed',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationAuditEventId: retryResult.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyAuditEventId: retryResult.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateAuditEventId: retryResult.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus: 'executed',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterAuditEventId: retryExecution.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterRunId: retryExecution.retryRunId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyAuditEventId: retryExecution.auditEventId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyRunId: retryExecution.retryRunId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunId: retryExecution.retryRunId,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunStatus: 'complete',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyOutputMessageCount: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyOutputArtifactCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRecoveryRequired: false,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus: 'ready',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanIssueCount: 0,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanKind: 'archive_retry_success',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecommendedAction: 'archive_retry_success_evidence',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecoveryRequired: false,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus: 'blocked',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIssueCount: 1,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey: null,
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus: 'none',
      checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalId: null,
    })
  })

  it('reuses a stored checkpoint restore runtime runner lifecycle recovery retry outcome mutation request idempotently', async () => {
    const project = await createProject({ name: 'Retry outcome mutation adapter', goal: 'Idempotent retry outcome mutation adapter' })
    const idempotencyKey = 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation:retry_outcome_recovery_execution_key'
    const auditEventId = 'evt_retry_outcome_mutation_adapter'
    const outboxId = 'outbox_retry_outcome_mutation_adapter'
    const now = Date.now()

    ;(globalThis as TestGlobal).__testDb!.insert(schema.projectEvents).values({
      id: auditEventId,
      projectId: project.id,
      taskId: null,
      type: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_outcome_requested',
      actorType: 'user',
      actorId: 'operator',
      idempotencyKey,
      payload: {
        type: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_outcome_requested',
        retryOutcomeMutationIdempotencyKey: idempotencyKey,
        retryOutcomeRecoveryExecutionPlanId: 'crcrrlrreplan_retry_outcome',
        retryOutcomeRecoveryExecutionIdempotencyKey: 'retry_outcome_recovery_execution_key',
        retryOutcomeApprovalId: 'papr_retry_outcome',
        retryOutcomeApprovalStatus: 'APPROVED',
        retryOutcomeApprovalVersion: 1,
        retryOutcomePlanId: 'crcrrlrro_plan_retry_outcome',
        retryOutcomePlanStatus: 'ready',
        retryOutcomePlanKind: 'manual_retry_recovery',
        retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
        retryLifecycleCompletionVerificationId: 'crcrrlrlcv_retry_outcome',
        retryRunId: 'run_retry_outcome',
        recoveryRequired: true,
        reason: 'Retry outcome recovery request already recorded.',
        retryOutcomeMutationMode: 'record_manual_retry_outcome_recovery_request_only_no_retry',
        expectedEffects: [],
        forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
        executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_intent_only_no_retry',
      },
      createdAt: now,
    }).run()
    const storedEvent = await (globalThis as TestGlobal).__testDb!.query.projectEvents.findFirst({
      where: eq(schema.projectEvents.id, auditEventId),
    }).then((row) => row ?? null)
    expect(storedEvent).not.toBeNull()
    ;(globalThis as TestGlobal).__testDb!.insert(schema.projectEventOutbox).values({
      id: outboxId,
      projectId: project.id,
      eventId: auditEventId,
      eventOrdinal: storedEvent!.eventOrdinal,
      consumerKey: 'project_replay',
      status: 'pending',
      attempts: 0,
      availableAt: now,
      payload: {
        projectId: project.id,
        eventId: auditEventId,
        eventOrdinal: storedEvent!.eventOrdinal,
        type: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_outcome_requested',
        actorType: 'user',
        actorId: 'operator',
        payload: storedEvent!.payload,
      },
      lastError: null,
      createdAt: now,
      dispatchedAt: null,
      updatedAt: now,
    }).run()

    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter({
      projectId: project.id,
      recoveryApprovalId: 'papr_retry_outcome',
      expectedIdempotencyKey: idempotencyKey,
      executedBy: 'operator',
      confirmRetryOutcomeMutation: true,
      reason: 'Repeat the stored retry outcome mutation request.',
    })

    expect(result).toMatchObject({
      projectId: project.id,
      status: 'already_applied',
      retryOutcomeMutationIdempotencyKey: idempotencyKey,
      retryOutcomeRecoveryExecutionPlanId: 'crcrrlrreplan_retry_outcome',
      retryOutcomeRecoveryExecutionIdempotencyKey: 'retry_outcome_recovery_execution_key',
      retryOutcomeApprovalId: 'papr_retry_outcome',
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: 1,
      retryOutcomePlanId: 'crcrrlrro_plan_retry_outcome',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: 'crcrrlrlcv_retry_outcome',
      retryRunId: 'run_retry_outcome',
      recoveryRequired: true,
      retryOutcomeMutationMode: 'record_manual_retry_outcome_recovery_request_only_no_retry',
      auditEventId,
      outboxId: null,
      executedWrites: 0,
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_intent_only_no_retry',
    })
    expect(result.writeOrder).toEqual([
      'verify_retry_outcome_recovery_execution_plan_ready',
      'verify_retry_outcome_recovery_mutation_idempotency',
      'append_manual_retry_outcome_recovery_requested_event',
      'enqueue_manual_retry_outcome_recovery_evidence',
      'verify_retry_outcome_recovery_mutation_result',
    ])
    expect(result.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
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
    ]))

    const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification({
      projectId: project.id,
      recoveryApprovalId: 'papr_retry_outcome',
    })
    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      retryOutcomeMutationDryRunStatus: 'ready',
      retryOutcomeMutationIdempotencyKey: idempotencyKey,
      retryOutcomeRecoveryExecutionPlanId: 'crcrrlrreplan_retry_outcome',
      retryOutcomeRecoveryExecutionIdempotencyKey: 'retry_outcome_recovery_execution_key',
      retryOutcomeApprovalId: 'papr_retry_outcome',
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: 1,
      retryOutcomePlanId: 'crcrrlrro_plan_retry_outcome',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: 'crcrrlrlcv_retry_outcome',
      retryRunId: 'run_retry_outcome',
      auditEventId,
      outboxId,
      graphProjectionStatus: 'executed',
    })
    expect(verification.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(verification.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'agentrunner_retry',
      'runner_queue_mutation',
      'task_lease_mutation',
      'worker_lease_mutation',
      'langgraph_adapter',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('does not request checkpoint restore runtime runner lifecycle recovery approval for archive plans', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Blocked checkpoint restore runtime runner lifecycle recovery approval')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_approval_archive',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'complete',
          finishedAt: Date.now(),
        })
        insertAgentOutputMessage({
          messageId: 'msg_runtime_resume_recovery_approval_archive',
          conversationId: args.conversationId,
          runId: 'run_runtime_resume_recovery_approval_archive',
          agentId: args.agentId,
        })
        return { runId: 'run_runtime_resume_recovery_approval_archive' }
      },
    })
    const beforeApprovals = countRows('project_approvals')

    await expect(requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId: project.id,
      requestedBy: 'operator',
      approvalId: resumeApproval.approval.approvalId,
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_PLAN_BLOCKED' })

    expect(countRows('project_approvals')).toBe(beforeApprovals)
  })

  it('blocks checkpoint restore runtime runner lifecycle recovery plan before lifecycle completion is ready', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Blocked checkpoint restore runtime runner lifecycle recovery plan')
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runnerDispatchIdempotencyKey,
      executedBy: 'operator',
      confirmRunnerDispatch: true,
    })
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor: async (args) => {
        insertAgentRun({
          runId: 'run_runtime_resume_recovery_plan_waiting',
          conversationId: args.conversationId,
          agentId: args.agentId,
          triggerMessageId: args.triggerMessageId,
          status: 'running',
        })
        return { runId: 'run_runtime_resume_recovery_plan_waiting' }
      },
    })

    const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      runId: 'run_runtime_resume_recovery_plan_waiting',
      agentRunStatus: 'running',
      lifecycleOutcome: null,
      recoveryRequired: false,
      planKind: 'blocked',
      recommendedAction: 'wait_for_terminal_lifecycle',
      archivePlanSteps: [],
      recoveryPlanSteps: [],
    })
    expect(plan.blockedReasons).toEqual(expect.arrayContaining([
      'Lifecycle completion verification must be ready before a recovery plan can be trusted.',
      'A terminal lifecycle outcome is required before generating archive or recovery plan steps.',
    ]))
  })

  it('blocks checkpoint restore runtime runner dispatch execution adapter without request evidence', async () => {
    const { project, resumeApproval, runnerDispatchIdempotencyKey } = await createReadyRunnerDispatchMutationChain('Blocked checkpoint restore runtime runner dispatch execution adapter')
    const runnerExecutor = vi.fn(async () => ({ runId: 'run_should_not_start' }))
    const beforeEvents = countRows('project_events')

    await expect(executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint.restore.runtime_resume.runner_execution_started:${runnerDispatchIdempotencyKey}`,
      executedBy: 'operator',
      confirmRunnerExecution: true,
      runnerExecutor,
    })).rejects.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE' })

    expect(runnerExecutor).not.toHaveBeenCalled()
    expect(countRows('project_events')).toBe(beforeEvents)
  })

  it('blocks checkpoint restore runtime resume dispatch dry-run before execution gate is ready', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint restore runtime dispatch dry-run')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeOutbox = countRows('project_event_outbox')

    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      status: 'blocked',
      executionGateStatus: 'blocked',
      dispatchIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      duplicateDispatchEventId: null,
    })
    expect(dryRun.checks.find((check) => check.id === 'execution-gate-ready')).toMatchObject({ status: 'fail' })
    expect(dryRun.checks.find((check) => check.id === 'runner-dispatch-simulated-only')).toMatchObject({ status: 'pass' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('blocks checkpoint restore runtime resume dispatch dry-run when dispatch idempotency already exists', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Duplicate checkpoint restore runtime dispatch dry-run')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const restore = await executeCheckpointResumeRestoreMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const applied = await executeCheckpointResumeCheckpointRestore({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executedBy: 'operator',
    })
    const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
    await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedIdempotencyKey: runtimeIdempotencyKey,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.insert(schema.projectEvents).values({
      id: 'pevt_runtime_dispatch_duplicate',
      projectId: project.id,
      taskId: null,
      type: 'checkpoint.restore.runtime_resume.dispatch_requested',
      actorType: 'user',
      actorId: 'operator',
      idempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
      payload: { idempotencyKey: runtimeIdempotencyKey },
      createdAt: Date.now(),
    }).run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')
    const beforeOutbox = countRows('project_event_outbox')

    const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(dryRun).toMatchObject({
      status: 'blocked',
      dispatchIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
      duplicateDispatchEventId: 'pevt_runtime_dispatch_duplicate',
    })
    expect(dryRun.checks.find((check) => check.id === 'duplicate-dispatch-event-absent')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
    expect(countRows('project_event_outbox')).toBe(beforeOutbox)
  })

  it('builds checkpoint resume restore execution plan from ready restore readiness without mutating state', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume restore execution plan')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const plan = await getCheckpointResumeRestoreExecutionPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      restoreReadinessStatus: 'ready',
      recoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      idempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
      executionPolicy: 'restore_execution_plan_only_no_mutation',
    })
    expect(plan.touchedDomains.map((domain) => domain.id)).toEqual([
      'checkpoint_snapshot',
      'project_event_cursor',
      'project_status_version',
      'runner_state',
      'audit_evidence',
    ])
    expect(plan.touchedDomains.find((domain) => domain.id === 'runner_state')).toMatchObject({
      mode: 'unchanged',
      expectedWrites: 0,
    })
    expect(plan.writeOrder).toEqual([
      'verify_restore_readiness',
      'capture_pre_restore_snapshot',
      'apply_checkpoint_snapshot',
      'advance_project_event_cursor',
      'append_restore_audit_event',
      'mark_restore_decision_applied',
      'verify_restored_projection',
    ])
    expect(plan.rollbackPrerequisites.length).toBeGreaterThan(0)
    expect(plan.humanConfirmationPoints.length).toBeGreaterThan(0)
    expect(plan.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'checkpoint_restore',
      'agentrunner_dispatch',
      'remote_runner_execution',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore execution plan when restore readiness is blocked', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint resume restore execution plan')
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const plan = await getCheckpointResumeRestoreExecutionPlan({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(plan).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      restoreReadinessStatus: 'blocked',
      recoveryDecisionId: null,
      checkpointId: null,
      idempotencyKey: null,
      executionPolicy: 'restore_execution_plan_only_no_mutation',
    })
    expect(plan.blockedReasons).toEqual(expect.arrayContaining([
      expect.stringContaining('Restore readiness'),
      expect.stringContaining('Post-mutation verification'),
    ]))
    expect(plan.touchedDomains.every((domain) => domain.expectedWrites === 0)).toBe(true)
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('reports checkpoint resume restore readiness after verified mutation without mutating state', async () => {
    const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain('Checkpoint resume restore readiness')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const readiness = await getCheckpointResumeRestoreReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      projectId: project.id,
      status: 'ready',
      issueCount: 0,
      postMutationVerificationStatus: 'ready',
      recoveryDecisionId: mutation.recoveryDecisionId,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      checkpointSnapshotAvailable: true,
      checkpointProjectVersion: 1,
      currentProjectVersion: 1,
      activeLeaseTaskIds: [],
      preResumeCheckpointId: checkpoint.id,
      executionPolicy: 'restore_readiness_only_no_runtime_resume',
    })
    expect(readiness.cursorDelta).not.toBeNull()
    expect(readiness.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(readiness.forbiddenRuntimeActions).toEqual(expect.arrayContaining([
      'checkpoint_restore',
      'agentrunner_dispatch',
      'remote_runner_execution',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore readiness before mutation evidence exists', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint resume restore readiness')
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const readiness = await getCheckpointResumeRestoreReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      postMutationVerificationStatus: 'blocked',
      recoveryDecisionId: null,
      resumeApprovalId: resumeApproval.approval.approvalId,
      checkpointId: null,
      checkpointSnapshotAvailable: false,
      preResumeCheckpointId: null,
    })
    expect(readiness.blockedReasons).toEqual(expect.arrayContaining([
      expect.stringContaining('Post-mutation verification'),
      'Referenced checkpoint is required before restore readiness.',
      'A pre-resume checkpoint must be available before runtime restore.',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore readiness when project version changed after checkpoint', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Stale checkpoint resume restore readiness')
    await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.update(schema.projects)
      .set({ version: 2, updatedAt: Date.now() })
      .where(eq(schema.projects.id, project.id))
      .run()
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const readiness = await getCheckpointResumeRestoreReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      status: 'blocked',
      checkpointProjectVersion: 1,
      currentProjectVersion: 2,
    })
    expect(readiness.checks.find((check) => check.id === 'project-version-compatible')).toMatchObject({ status: 'fail' })
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume restore readiness when an active runner lease exists', async () => {
    const { project, task, resumeApproval } = await createReadyCheckpointResumeChain('Active lease checkpoint resume restore readiness')
    await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.update(schema.projectTasks)
      .set({
        status: 'RUNNING',
        leaseOwner: 'runner-active',
        leaseExpiresAt: Date.now() + 60_000,
        updatedAt: Date.now(),
      })
      .where(eq(schema.projectTasks.id, task.id))
      .run()
    const beforeEvents = countRows('project_events')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const readiness = await getCheckpointResumeRestoreReadiness({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(readiness).toMatchObject({
      status: 'blocked',
      activeLeaseTaskIds: [task.id],
    })
    expect(readiness.checks.find((check) => check.id === 'runner-idle-or-paused')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume post-mutation verification before mutation exists', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Blocked checkpoint resume post mutation verify')
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      projectId: project.id,
      status: 'blocked',
      recoveryDecisionId: null,
      resumeApprovalId: resumeApproval.approval.approvalId,
      approvalStatus: 'APPROVED',
      auditEventId: null,
      outboxId: null,
      graphProjectionStatus: 'ready',
    })
    expect(verification.blockedReasons).toEqual(expect.arrayContaining([
      'checkpoint_resume recovery decision is required.',
      `Audit event checkpoint.resume.executed is required.`,
      'Project replay outbox entry is required for the audit event.',
      'Graph projection reports mutation ready.',
    ]))
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks checkpoint resume post-mutation verification when audit outbox is missing', async () => {
    const { project, resumeApproval } = await createReadyCheckpointResumeChain('Inconsistent checkpoint resume post mutation verify')
    const mutation = await executeCheckpointResumeMutation({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
      expectedVersion: 2,
      executedBy: 'operator',
    })
    ;(globalThis as TestGlobal).__testDb!.delete(schema.projectEventOutbox)
      .where(eq(schema.projectEventOutbox.eventId, mutation.auditEventId!))
      .run()
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const verification = await getCheckpointResumePostMutationVerification({
      projectId: project.id,
      approvalId: resumeApproval.approval.approvalId,
    })

    expect(verification).toMatchObject({
      status: 'blocked',
      recoveryDecisionId: mutation.recoveryDecisionId,
      auditEventId: mutation.auditEventId,
      outboxId: null,
    })
    expect(verification.checks.find((check) => check.id === 'outbox-present')).toMatchObject({ status: 'fail' })
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('previews replay dry-run from ready candidate without writing project records', async () => {
    const project = await createProject({ name: 'Replay dry-run gate', goal: 'Simulate replay impact only' })
    await createProjectTask({ projectId: project.id, title: 'Replay dry-run task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for dry-run.',
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Replay dry-run checkpoint',
      summary: 'Checkpoint for dry-run.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(replayApproval.approval.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Replay approval approved for dry-run.',
    })
    const beforeEvents = countRows('project_events')
    const beforeApprovals = countRows('project_approvals')
    const beforeCheckpoints = countRows('project_checkpoints')
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await previewCheckpointReplayDryRun({ projectId: project.id })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      approvalId: replayApproval.approval.approvalId,
      checkpointId: checkpoint.id,
      status: 'ready',
      issueCount: 0,
      executionPolicy: 'dry_run_only_no_execution',
    })
    expect(dryRun.impacts.every((impact) => impact.expectedWrites === 0)).toBe(true)
    expect(dryRun.impacts.map((impact) => impact.id)).toEqual([
      'checkpoint-snapshot',
      'event-cursor-delta',
      'runtime-plan-reference',
      'approval-evidence',
      'runner-state-policy',
    ])
    expect(countRows('project_events')).toBe(beforeEvents)
    expect(countRows('project_approvals')).toBe(beforeApprovals)
    expect(countRows('project_checkpoints')).toBe(beforeCheckpoints)
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks replay dry-run when execution candidate is not ready', async () => {
    const project = await createProject({ name: 'Blocked replay dry-run', goal: 'Require ready candidate for dry-run' })
    await createProjectTask({ projectId: project.id, title: 'Blocked dry-run task', kind: 'planning' })
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const dryRun = await previewCheckpointReplayDryRun({ projectId: project.id })

    expect(dryRun).toMatchObject({
      projectId: project.id,
      approvalId: null,
      checkpointId: null,
      status: 'blocked',
    })
    expect(dryRun.blockedReasons).toContain('Replay execution candidate is not ready.')
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('blocks replay execution candidate until replay approval is approved', async () => {
    const project = await createProject({ name: 'Blocked replay execution candidate', goal: 'Require approved replay approval' })
    await createProjectTask({ projectId: project.id, title: 'Blocked candidate task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
    const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    await resolveProjectApproval(review.review.approvalId, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Graph draft approved for candidate block test.',
    })
    await createProjectCheckpoint({
      projectId: project.id,
      label: 'Blocked replay execution checkpoint',
      summary: 'Checkpoint for blocked execution candidate.',
      createdBy: 'operator',
    })
    const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
    const beforeRecoveryDecisions = countRows('project_recovery_decisions')

    const candidate = await getCheckpointReplayExecutionCandidate({ projectId: project.id, approvalId: replayApproval.approval.approvalId })

    expect(candidate).toMatchObject({
      approvalId: replayApproval.approval.approvalId,
      approvalStatus: 'REQUESTED',
      status: 'blocked',
      canExecute: false,
      blockedReason: 'Replay approval is REQUESTED, not APPROVED.',
    })
    expect(countRows('project_recovery_decisions')).toBe(beforeRecoveryDecisions)
  })

  it('does not create checkpoint replay approval for a blocked preview', async () => {
    const project = await createProject({ name: 'Blocked replay approval', goal: 'Block approval when replay is not ready' })
    await createProjectTask({ projectId: project.id, title: 'Blocked replay approval task', kind: 'planning' })
    const beforeApprovals = countRows('project_approvals')

    await expect(requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' }))
      .rejects.toMatchObject({ code: 'GRAPH_RUNTIME_REPLAY_PREVIEW_BLOCKED' })

    expect(countRows('project_approvals')).toBe(beforeApprovals)
  })

  it('blocks checkpoint replay preview when no checkpoint exists', async () => {
    const project = await createProject({ name: 'Missing replay checkpoint', goal: 'Require checkpoint for preview' })
    await createProjectTask({ projectId: project.id, title: 'No checkpoint task', kind: 'planning' })

    const replay = await previewCheckpointReplay({ projectId: project.id })

    expect(replay).toMatchObject({
      projectId: project.id,
      checkpointId: null,
      status: 'blocked',
      compileStatus: 'blocked',
    })
    expect(replay.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'checkpoint-required', severity: 'blocker' }),
      expect.objectContaining({ id: 'compile-ready-required', severity: 'blocker' }),
    ]))
  })
})

async function createReadyCheckpointResumeChain(name: string) {
  const project = await createProject({ name, goal: 'Create ready checkpoint resume chain' })
  const task = await createProjectTask({ projectId: project.id, title: `${name} task`, kind: 'planning' })
  await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })
  const review = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
  await resolveProjectApproval(review.review.approvalId, {
    expectedVersion: 1,
    status: 'APPROVED',
    resolvedBy: 'operator',
    decisionReason: 'Graph draft approved for checkpoint resume chain.',
  })
  const checkpoint = await createProjectCheckpoint({
    projectId: project.id,
    label: `${name} checkpoint`,
    summary: 'Checkpoint for ready resume chain.',
    createdBy: 'operator',
  })
  const replayApproval = await requestCheckpointReplayApproval({ projectId: project.id, requestedBy: 'operator' })
  await resolveProjectApproval(replayApproval.approval.approvalId, {
    expectedVersion: 1,
    status: 'APPROVED',
    resolvedBy: 'operator',
    decisionReason: 'Replay approval approved for checkpoint resume chain.',
  })
  await previewCheckpointReplayDryRun({ projectId: project.id })
  const resumeApproval = await requestCheckpointReplayResumeApproval({
    projectId: project.id,
    requestedBy: 'operator',
    reason: 'Authorize checkpoint resume chain.',
  })
  await resolveProjectApproval(resumeApproval.approval.approvalId, {
    expectedVersion: 1,
    status: 'APPROVED',
    resolvedBy: 'operator',
    decisionReason: 'Resume approval approved for checkpoint resume chain.',
  })

  return { project, task, checkpoint, resumeApproval }
}

async function bindProjectRunnerConversation(projectId: string): Promise<{
  agentId: string
  conversationId: string
  workspaceId: string
  messageId: string
}> {
  const now = Date.now()
  const agentId = 'ag_runner_gate'
  const conversationId = 'conv_runner_gate'
  const workspaceId = 'wsp_runner_gate'
  const messageId = 'msg_runner_gate'
  ;(globalThis as TestGlobal).__testDb!.insert(schema.agents).values({
    id: agentId,
    name: 'Runner Gate Agent',
    avatar: ':',
    description: 'Agent used by runner dispatch gate tests.',
    capabilities: ['runtime_resume'],
    systemPrompt: 'Resume verified checkpoint restore runtime work.',
    adapterName: 'custom',
    modelProvider: null,
    modelId: null,
    apiKey: null,
    apiBaseUrl: null,
    toolNames: [],
    workspacePathAllowlist: [],
    isBuiltin: false,
    isOrchestrator: false,
    supportsVision: false,
    mcpServerIds: [],
    skillIds: [],
    createdAt: now,
  }).run()
  ;(globalThis as TestGlobal).__testDb!.insert(schema.conversations).values({
    id: conversationId,
    title: 'Runner gate conversation',
    mode: 'single',
    agentIds: [agentId],
    pinnedMessageIds: [],
    bookmarkedMessageIds: [],
    archived: false,
    pinnedAt: null,
    fsWriteApprovalMode: 'review',
    projectId,
    autoRetroEnabled: true,
    createdAt: now,
    updatedAt: now,
  }).run()
  ;(globalThis as TestGlobal).__testDb!.insert(schema.workspaces).values({
    id: workspaceId,
    conversationId,
    rootPath: 'E:/bitdance-agenthub/.agenthub-data/workspaces/conv_runner_gate',
    mode: 'sandbox',
    boundPath: null,
    createdAt: now,
  }).run()
  ;(globalThis as TestGlobal).__testDb!.insert(schema.messages).values({
    id: messageId,
    conversationId,
    role: 'user',
    agentId: null,
    parts: [{ type: 'text', content: 'Resume checkpoint restore runtime work.' }],
    status: 'complete',
    parentMessageId: null,
    mentionedAgentIds: [],
    runId: null,
    usage: null,
    createdAt: now,
  }).run()
  ;(globalThis as TestGlobal).__testDb!.update(schema.projects)
    .set({ primaryConversationId: conversationId, workspaceId, updatedAt: now })
    .where(eq(schema.projects.id, projectId))
    .run()
  return { agentId, conversationId, workspaceId, messageId }
}

async function createReadyRunnerDispatchMutationChain(name: string) {
  const { project, checkpoint, resumeApproval } = await createReadyCheckpointResumeChain(name)
  const runner = await bindProjectRunnerConversation(project.id)
  const mutation = await executeCheckpointResumeMutation({
    projectId: project.id,
    approvalId: resumeApproval.approval.approvalId,
    expectedVersion: 2,
    executedBy: 'operator',
  })
  const restore = await executeCheckpointResumeRestoreMutation({
    projectId: project.id,
    approvalId: resumeApproval.approval.approvalId,
    expectedIdempotencyKey: `checkpoint_restore:${project.id}:${checkpoint.id}:${mutation.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
    executedBy: 'operator',
  })
  const applied = await executeCheckpointResumeCheckpointRestore({
    projectId: project.id,
    approvalId: resumeApproval.approval.approvalId,
    expectedIdempotencyKey: `checkpoint_restore_adapter:${project.id}:${checkpoint.id}:${restore.recoveryDecisionId}:${resumeApproval.approval.approvalId}`,
    executedBy: 'operator',
  })
  const runtimeIdempotencyKey = `checkpoint_restore_runtime_resume:${project.id}:${checkpoint.id}:${applied.restoreRecoveryDecisionId}:${resumeApproval.approval.approvalId}`
  await executeCheckpointResumeCheckpointRestoreRuntimeResumeMutation({
    projectId: project.id,
    approvalId: resumeApproval.approval.approvalId,
    expectedIdempotencyKey: runtimeIdempotencyKey,
    executedBy: 'operator',
  })
  const approval = await requestCheckpointResumeCheckpointRestoreRuntimeResumeDispatchApproval({
    projectId: project.id,
    approvalId: resumeApproval.approval.approvalId,
    requestedBy: 'operator',
  })
  await resolveProjectApproval(approval.approval.approvalId, {
    expectedVersion: 1,
    status: 'APPROVED',
    resolvedBy: 'operator',
    decisionReason: 'Dispatch approval approved for runner dispatch mutation.',
  })
  const dispatch = await executeCheckpointResumeCheckpointRestoreRuntimeResumeDispatchMutation({
    projectId: project.id,
    dispatchApprovalId: approval.approval.approvalId,
    expectedIdempotencyKey: `checkpoint.restore.runtime_resume.dispatch_requested:${runtimeIdempotencyKey}`,
    executedBy: 'operator',
  })
  const runnerDispatchIdempotencyKey = [
    'checkpoint.restore.runtime_resume.runner_dispatch_requested',
    project.id,
    checkpoint.id,
    applied.restoreRecoveryDecisionId,
    `crcrep_${applied.restoreRecoveryDecisionId}`,
    resumeApproval.approval.approvalId,
    runner.conversationId,
    runner.agentId,
    runner.messageId,
  ].join(':')

  return { project, checkpoint, resumeApproval, runner, applied, dispatch, runnerDispatchIdempotencyKey }
}

function insertAgentRun(input: {
  runId: string
  conversationId: string
  agentId: string
  triggerMessageId: string
  status?: 'created' | 'queued' | 'running' | 'waiting_approval' | 'complete' | 'failed' | 'aborted' | 'cancelled' | 'finalized'
  error?: string | null
  finishedAt?: number | null
}) {
  ;(globalThis as TestGlobal).__testDb!.insert(schema.agentRuns).values({
    id: input.runId,
    conversationId: input.conversationId,
    agentId: input.agentId,
    triggerMessageId: input.triggerMessageId,
    status: input.status ?? 'created',
    error: input.error ?? null,
    parentRunId: null,
    usage: null,
    startedAt: Date.now(),
    finishedAt: input.finishedAt ?? null,
  }).run()
}

function insertAgentOutputMessage(input: {
  messageId: string
  conversationId: string
  agentId: string
  runId: string
}) {
  ;(globalThis as TestGlobal).__testDb!.insert(schema.messages).values({
    id: input.messageId,
    conversationId: input.conversationId,
    role: 'agent',
    agentId: input.agentId,
    parts: [{ type: 'text', content: 'Runner lifecycle completion output.' }],
    status: 'complete',
    parentMessageId: null,
    mentionedAgentIds: [],
    runId: input.runId,
    usage: null,
    createdAt: Date.now(),
  }).run()
}

function countRows(
  table:
    | 'project_events'
    | 'project_approvals'
    | 'project_checkpoints'
    | 'project_recovery_decisions'
    | 'project_event_outbox'
    | 'agent_runs'
    | 'messages'
    | 'dispatch_tasks'
    | 'worker_leases',
): number {
  return (sqliteMem.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number }).count
}
