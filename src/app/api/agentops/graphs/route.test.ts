import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getGraphRuntimeGateSnapshot: vi.fn(),
  saveGraphDraft: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GraphRuntimeGateSnapshotSchema } from '@/shared/roadmap-domain-contracts'

import { GET, POST } from './route'

describe('/api/agentops/graphs', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns graph runtime gate snapshot', async () => {
    service.getGraphRuntimeGateSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: {
        graphs: 1,
        nodes: 4,
        waitingHuman: 1,
        blocked: 0,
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
        checkpointReplayResumeExecutionGateReady: 0,
        checkpointReplayResumeExecutionGateBlocked: 0,
        checkpointResumeAdapterSpikeReady: 0,
        checkpointResumeAdapterSpikeBlocked: 1,
        checkpointResumeDecisionSchemaGateReady: 0,
        checkpointResumeDecisionSchemaGateBlocked: 1,
        checkpointResumeWritePlanReady: 0,
        checkpointResumeWritePlanBlocked: 1,
        checkpointResumeExecutionDryRunReady: 0,
        checkpointResumeExecutionDryRunBlocked: 1,
        checkpointResumeMutationReady: 0,
        checkpointResumeMutationBlocked: 1,
        checkpointResumeMutationExecuted: 0,
        checkpointResumePostMutationVerifyReady: 0,
        checkpointResumePostMutationVerifyBlocked: 1,
        checkpointResumeRestoreReadinessReady: 0,
        checkpointResumeRestoreReadinessBlocked: 1,
        checkpointResumeRestoreExecutionPlanReady: 0,
        checkpointResumeRestoreExecutionPlanBlocked: 1,
        checkpointResumeRestoreMutationDryRunReady: 0,
        checkpointResumeRestoreMutationDryRunBlocked: 1,
        checkpointResumeRestoreMutationReady: 0,
        checkpointResumeRestoreMutationBlocked: 1,
        checkpointResumeRestoreMutationExecuted: 0,
        checkpointResumeRestorePostMutationVerifyReady: 0,
        checkpointResumeRestorePostMutationVerifyBlocked: 1,
      },
      graphs: [
        {
          id: 'graph_prj_1',
          graphName: 'Graph project graph draft',
          plannerNode: 'graph:prj_1:planner',
          executorNodes: ['graph:prj_1:task:ptsk_1'],
          routerNode: 'graph:prj_1:tool-router',
          humanGateNodes: ['graph:prj_1:approval:papr_1'],
          status: 'waiting_human',
          checkpointId: 'pchk_1',
          projectId: 'prj_1',
          projectName: 'Graph project',
          rootTaskId: 'ptsk_1',
          savedDraftCount: 0,
          latestSavedDraftEventId: null,
          latestSavedAt: null,
          draftReviewCount: 0,
          latestDraftReviewApprovalId: null,
          latestDraftReviewStatus: null,
          runtimePlanCompileStatus: 'blocked',
          runtimePlanCompileIssueCount: 1,
          runtimePlanCompileApprovalId: null,
          checkpointReplayPreviewStatus: 'blocked',
          checkpointReplayPreviewIssueCount: 1,
          checkpointReplayPreviewCheckpointId: null,
          checkpointReplayApprovalStatus: 'blocked',
          checkpointReplayApprovalId: null,
          checkpointReplayExecutionCandidateStatus: 'none',
          checkpointReplayExecutionCandidateApprovalId: null,
          checkpointReplayDryRunStatus: 'blocked',
          checkpointReplayDryRunIssueCount: 2,
          checkpointReplayDryRunApprovalId: null,
          checkpointReplayResumeApprovalStatus: 'blocked',
          checkpointReplayResumeApprovalId: null,
          checkpointReplayResumeExecutionGateStatus: 'none',
          checkpointReplayResumeExecutionApprovalId: null,
          checkpointResumeAdapterSpikeStatus: 'blocked',
          checkpointResumeAdapterSpikeIssueCount: 3,
          checkpointResumeDecisionSchemaGateStatus: 'blocked',
          checkpointResumeDecisionSchemaGateIssueCount: 6,
          checkpointResumeWritePlanStatus: 'blocked',
          checkpointResumeWritePlanIssueCount: 10,
          checkpointResumeExecutionDryRunStatus: 'blocked',
          checkpointResumeExecutionDryRunIssueCount: 14,
          checkpointResumeMutationStatus: 'blocked',
          checkpointResumeMutationIssueCount: 14,
          checkpointResumeMutationDecisionId: null,
          checkpointResumePostMutationVerifyStatus: 'blocked',
          checkpointResumePostMutationVerifyIssueCount: 5,
          checkpointResumePostMutationVerifyAuditEventId: null,
          checkpointResumeRestoreReadinessStatus: 'blocked',
          checkpointResumeRestoreReadinessIssueCount: 6,
          checkpointResumeRestoreReadinessCheckpointId: null,
          checkpointResumeRestoreExecutionPlanStatus: 'blocked',
          checkpointResumeRestoreExecutionPlanIssueCount: 6,
          checkpointResumeRestoreExecutionPlanIdempotencyKey: null,
          checkpointResumeRestoreMutationDryRunStatus: 'blocked',
          checkpointResumeRestoreMutationDryRunIssueCount: 6,
          checkpointResumeRestoreMutationDryRunIdempotencyKey: null,
          checkpointResumeRestoreMutationStatus: 'blocked',
          checkpointResumeRestoreMutationIssueCount: 6,
          checkpointResumeRestoreMutationAuditEventId: null,
          checkpointResumeRestorePostMutationVerifyStatus: 'blocked',
          checkpointResumeRestorePostMutationVerifyIssueCount: 6,
          checkpointResumeRestorePostMutationVerifyAuditEventId: null,
          nodes: [
            node('graph:prj_1:planner', 'Planner', 'planner', 'complete', 'synthetic'),
            node('graph:prj_1:task:ptsk_1', 'Task', 'executor', 'running', 'task', 'ptsk_1'),
            node('graph:prj_1:approval:papr_1', 'Approval REQUESTED', 'human_gate', 'waiting_human', 'approval', 'papr_1'),
            node('graph:prj_1:checkpoint:pchk_1', 'Checkpoint', 'checkpoint', 'complete', 'checkpoint', 'pchk_1'),
          ],
          edges: [
            {
              id: 'edge:prj_1:planner:ptsk_1',
              fromNodeId: 'graph:prj_1:planner',
              toNodeId: 'graph:prj_1:task:ptsk_1',
              edgeType: 'plan_to_task',
              guard: 'Planner has a task draft.',
            },
          ],
          nextAction: 'Resolve human gates.',
          blockedReason: null,
          generatedAt: 1,
        },
      ],
    })

    const response = await GET()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(GraphRuntimeGateSnapshotSchema.parse(body.graphRuntimeGate).summary.graphs).toBe(1)
  })

  it('saves a graph draft', async () => {
    service.saveGraphDraft.mockResolvedValue({
      id: 'gdr_pevt_1',
      projectId: 'prj_1',
      graphId: 'graph_prj_1',
      graphVersion: 1,
      savedBy: 'operator',
      reason: 'Freeze draft.',
      sourceEventId: 'pevt_1',
      savedAt: 2,
      graph: {
        id: 'graph_prj_1',
        graphName: 'Graph project graph draft',
        plannerNode: 'graph:prj_1:planner',
        executorNodes: ['graph:prj_1:task:ptsk_1'],
        routerNode: 'graph:prj_1:tool-router',
        humanGateNodes: [],
        status: 'ready',
        checkpointId: null,
        projectId: 'prj_1',
        projectName: 'Graph project',
        rootTaskId: 'ptsk_1',
        savedDraftCount: 0,
        latestSavedDraftEventId: null,
        latestSavedAt: null,
        draftReviewCount: 0,
        latestDraftReviewApprovalId: null,
        latestDraftReviewStatus: null,
        runtimePlanCompileStatus: 'blocked',
        runtimePlanCompileIssueCount: 1,
        runtimePlanCompileApprovalId: null,
        checkpointReplayPreviewStatus: 'blocked',
        checkpointReplayPreviewIssueCount: 1,
        checkpointReplayPreviewCheckpointId: null,
        checkpointReplayApprovalStatus: 'blocked',
        checkpointReplayApprovalId: null,
        checkpointReplayExecutionCandidateStatus: 'none',
        checkpointReplayExecutionCandidateApprovalId: null,
        checkpointReplayDryRunStatus: 'blocked',
        checkpointReplayDryRunIssueCount: 2,
        checkpointReplayDryRunApprovalId: null,
        checkpointReplayResumeApprovalStatus: 'blocked',
        checkpointReplayResumeApprovalId: null,
        checkpointReplayResumeExecutionGateStatus: 'none',
        checkpointReplayResumeExecutionApprovalId: null,
        checkpointResumeAdapterSpikeStatus: 'blocked',
        checkpointResumeAdapterSpikeIssueCount: 3,
        checkpointResumeDecisionSchemaGateStatus: 'blocked',
        checkpointResumeDecisionSchemaGateIssueCount: 6,
        checkpointResumeWritePlanStatus: 'blocked',
        checkpointResumeWritePlanIssueCount: 10,
        checkpointResumeExecutionDryRunStatus: 'blocked',
        checkpointResumeExecutionDryRunIssueCount: 14,
        checkpointResumeMutationStatus: 'blocked',
        checkpointResumeMutationIssueCount: 14,
        checkpointResumeMutationDecisionId: null,
        checkpointResumePostMutationVerifyStatus: 'blocked',
        checkpointResumePostMutationVerifyIssueCount: 5,
        checkpointResumePostMutationVerifyAuditEventId: null,
        checkpointResumeRestoreReadinessStatus: 'blocked',
        checkpointResumeRestoreReadinessIssueCount: 6,
        checkpointResumeRestoreReadinessCheckpointId: null,
        checkpointResumeRestoreExecutionPlanStatus: 'blocked',
        checkpointResumeRestoreExecutionPlanIssueCount: 6,
        checkpointResumeRestoreExecutionPlanIdempotencyKey: null,
        checkpointResumeRestoreMutationDryRunStatus: 'blocked',
        checkpointResumeRestoreMutationDryRunIssueCount: 6,
        checkpointResumeRestoreMutationDryRunIdempotencyKey: null,
        checkpointResumeRestoreMutationStatus: 'blocked',
        checkpointResumeRestoreMutationIssueCount: 6,
        checkpointResumeRestoreMutationAuditEventId: null,
        checkpointResumeRestorePostMutationVerifyStatus: 'blocked',
        checkpointResumeRestorePostMutationVerifyIssueCount: 6,
        checkpointResumeRestorePostMutationVerifyAuditEventId: null,
        nodes: [node('graph:prj_1:planner', 'Planner', 'planner', 'complete', 'synthetic')],
        edges: [],
        nextAction: 'Review draft.',
        blockedReason: null,
        generatedAt: 1,
      },
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      savedBy: 'operator',
      reason: 'Freeze draft.',
    }))

    expect(response.status).toBe(201)
    expect(service.saveGraphDraft).toHaveBeenCalledWith({
      projectId: 'prj_1',
      savedBy: 'operator',
      reason: 'Freeze draft.',
    })
    await expect(response.json()).resolves.toMatchObject({
      draft: { graphVersion: 1, sourceEventId: 'pevt_1' },
    })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function node(
  id: string,
  label: string,
  nodeType: 'planner' | 'executor' | 'tool_router' | 'human_gate' | 'checkpoint',
  status: 'pending' | 'running' | 'waiting_human' | 'blocked' | 'complete' | 'failed',
  source: 'project' | 'task' | 'approval' | 'checkpoint' | 'synthetic',
  sourceId: string | null = null,
) {
  return {
    id,
    label,
    nodeType,
    status,
    source,
    sourceId,
    detail: 'Node detail.',
    evidence: [],
  }
}
