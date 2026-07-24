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
  executeCheckpointResumeRestoreMutation,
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

function countRows(
  table: 'project_events' | 'project_approvals' | 'project_checkpoints' | 'project_recovery_decisions' | 'project_event_outbox',
): number {
  return (sqliteMem.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number }).count
}
