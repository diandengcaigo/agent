import { describe, expect, it } from 'vitest'

import type { AgentRunRow, ArtifactProvenanceRow, ArtifactRow, ProjectEventRow, ProjectTaskRow } from '@/db/schema'
import {
  ROADMAP_ENDPOINTS,
  ROADMAP_FIRST_SLICE_FIXTURE,
  ROADMAP_FIRST_SLICE_SCOPE,
  ROADMAP_TASK_ENDPOINTS,
  ROADMAP_TASK_REDUCERS,
  AgentDraftRecordSchema,
  CapabilityCardSchema,
  CheckpointContractSchema,
  EndpointContractSchema,
  GraphRunContractSchema,
  HandoffPacketSchema,
  ProjectMemoryNodeSchema,
  ReducerContractSchema,
  RoadmapContractFixtureSchema,
  RoadmapFirstSliceScopeSchema,
  ToolManifestContractSchema,
} from '@/shared/roadmap-domain-contracts'

import {
  deriveTaskBoardColumn,
  reduceTaskDetailProjection,
  toProjectTaskContract,
  toTaskBoardItem,
  toTaskDetail,
} from './roadmap-domain-projections'

function makeTask(overrides: Partial<ProjectTaskRow> = {}): ProjectTaskRow {
  return {
    id: 'ptsk_1',
    projectId: 'prj_1',
    title: 'Implement task board contracts',
    description: null,
    status: 'READY',
    kind: 'implementation',
    assigneeAgentId: null,
    role: 'developer',
    acceptanceCriteria: '["Board item maps from ProjectTaskRow"]',
    expectedArtifacts: '["contract-fixture"]',
    leaseOwner: null,
    leaseExpiresAt: null,
    version: 1,
    createdAt: 1_000,
    updatedAt: 2_000,
    completedAt: null,
    ...overrides,
  }
}

function makeEvent(overrides: Partial<ProjectEventRow> = {}): ProjectEventRow {
  return {
    eventOrdinal: 1,
    id: 'pevt_1',
    projectId: 'prj_1',
    taskId: 'ptsk_1',
    type: 'task.review_requested',
    actorType: 'agent',
    actorId: 'agent_reviewer_1',
    idempotencyKey: 'review-requested:ptsk_1',
    payload: {
      taskId: 'ptsk_1',
      evidence: [{ kind: 'artifact', id: 'artifact_1', label: 'Review packet' }],
    },
    createdAt: 3_000,
    ...overrides,
  }
}

describe('roadmap domain projections', () => {
  it('maps ProjectTaskRow into the D1 ProjectTaskContract', () => {
    const contract = toProjectTaskContract(makeTask())

    expect(contract.acceptanceCriteria).toEqual(['Board item maps from ProjectTaskRow'])
    expect(contract.expectedArtifacts).toEqual(['contract-fixture'])
    expect(contract.status).toBe('READY')
  })

  it.each([
    ['DRAFT', 'backlog'],
    ['READY', 'ready'],
    ['WAITING_DEPENDENCY', 'blocked'],
    ['BLOCKED', 'blocked'],
    ['RUNNING', 'running'],
    ['REVIEW_REQUIRED', 'review'],
    ['COMPLETED', 'done'],
    ['FAILED', 'failed'],
    ['CANCELLED', 'failed'],
  ] as const)('maps %s to board column %s', (status, column) => {
    expect(deriveTaskBoardColumn(status)).toBe(column)
  })

  it('creates a board item with blocker and next action projection', () => {
    const item = toTaskBoardItem(makeTask({ status: 'WAITING_DEPENDENCY' }))

    expect(item.column).toBe('blocked')
    expect(item.blocker?.reason).toContain('Waiting for dependency')
    expect(item.nextAction).toContain('Resolve')
  })

  it('creates a task detail projection from the same task contract', () => {
    const detail = toTaskDetail(makeTask({ status: 'REVIEW_REQUIRED' }))

    expect(detail.task.id).toBe('ptsk_1')
    expect(detail.task.status).toBe('REVIEW_REQUIRED')
    expect(detail.plan).toBeNull()
    expect(detail.review).toBeNull()
  })

  it('attaches event, artifact, and run evidence to task detail projection', () => {
    const detail = toTaskDetail(makeTask({ status: 'RUNNING' }), {
      events: [makeEvent({ type: 'task.claimed', payload: { taskId: 'ptsk_1', type: 'task.claimed' } })],
      artifactProvenance: [
        {
          id: 'apro_1',
          artifactId: 'artifact_1',
          projectId: 'prj_1',
          conversationId: 'conv_1',
          sourceKind: 'agent_tool',
          agentId: 'agent_dev_1',
          runId: 'run_1',
          taskId: 'ptsk_1',
          toolInvocationId: null,
          receipt: null,
          createdAt: 3_200,
        } satisfies ArtifactProvenanceRow,
      ],
      artifacts: [{ id: 'artifact_1' } as ArtifactRow],
      run: {
        id: 'run_1',
        conversationId: 'conv_1',
        agentId: 'agent_dev_1',
        triggerMessageId: null,
        status: 'running',
        error: null,
        parentRunId: null,
        usage: null,
        startedAt: 3_100,
        finishedAt: null,
      } satisfies AgentRunRow,
    })

    expect(detail.artifactIds).toEqual(['artifact_1'])
    expect(detail.runProjection).toMatchObject({ runId: 'run_1', status: 'running' })
    expect(detail.evidence.map((item) => `${item.kind}:${item.id}`)).toEqual([
      'event:pevt_1',
      'artifact:artifact_1',
      'run:run_1',
    ])
  })

  it('reduces review request and resolution events into task detail state', () => {
    const initial = toTaskDetail(makeTask({ status: 'RUNNING', updatedAt: 2_000 }))
    const detail = reduceTaskDetailProjection(initial, [
      makeEvent({
        eventOrdinal: 2,
        id: 'pevt_review_requested',
        type: 'task.review_requested',
        createdAt: 3_000,
        payload: {
          taskId: 'ptsk_1',
          type: 'task.review_requested',
          evidence: [{ kind: 'artifact', id: 'artifact_review_packet' }],
        },
      }),
      makeEvent({
        eventOrdinal: 3,
        id: 'pevt_review_resolved',
        type: 'task.review_resolved',
        createdAt: 4_000,
        payload: {
          taskId: 'ptsk_1',
          type: 'task.review_resolved',
          patch: {
            review: {
              taskId: 'ptsk_1',
              decision: 'approved',
              reviewerId: 'agent_reviewer_1',
              requiredEvidence: [],
              testResultArtifactIds: ['artifact_test_report'],
              comments: 'Evidence is sufficient.',
              createdAt: 4_000,
            },
          },
        },
      }),
    ])

    expect(detail.task.status).toBe('COMPLETED')
    expect(detail.task.completedAt).toBe(4_000)
    expect(detail.review).toMatchObject({ decision: 'approved', reviewerId: 'agent_reviewer_1' })
    expect(detail.artifactIds).toContain('artifact_test_report')
  })

  it('keeps project event reducer idempotent for repeated events', () => {
    const event = makeEvent({
      id: 'pevt_duplicate',
      payload: {
        taskId: 'ptsk_1',
        type: 'task.review_requested',
        evidence: [{ kind: 'artifact', id: 'artifact_once' }],
      },
    })
    const detail = reduceTaskDetailProjection(toTaskDetail(makeTask()), [event, event])

    expect(detail.task.status).toBe('REVIEW_REQUIRED')
    expect(detail.evidence.filter((item) => item.id === 'pevt_duplicate')).toHaveLength(1)
    expect(detail.evidence.filter((item) => item.id === 'artifact_once')).toHaveLength(1)
  })

  it('keeps endpoint and reducer contract fixtures schema-valid', () => {
    expect(ROADMAP_TASK_ENDPOINTS.map((endpoint) => EndpointContractSchema.parse(endpoint))).toHaveLength(4)
    expect(ROADMAP_ENDPOINTS.map((endpoint) => EndpointContractSchema.parse(endpoint))).toHaveLength(15)
    expect(ROADMAP_TASK_REDUCERS.map((reducer) => ReducerContractSchema.parse(reducer))).toHaveLength(3)
  })

  it('keeps deferred roadmap capability contracts schema-valid', () => {
    expect(
      ProjectMemoryNodeSchema.parse({
        id: 'mem_1',
        projectId: 'prj_1',
        scope: 'project',
        kind: 'decision',
        title: 'Project facts stay isolated by default',
        summary: 'Global memory can be inherited, but project facts do not leak across projects.',
        confidence: 0.9,
        updatedAt: 3_000,
      }),
    ).toMatchObject({ scope: 'project', inheritedFromGlobal: false })

    expect(
      CapabilityCardSchema.parse({
        id: 'cap_1',
        name: 'Recurring workflow packager',
        capabilityType: 'skill',
        description: 'Packages repeated work only when recurrence and validation evidence are strong.',
        confidence: 'high',
        validation: 'Requires two supporting evidence refs or a costly recurring workflow.',
      }),
    ).toMatchObject({ capabilityType: 'skill' })

    expect(
      AgentDraftRecordSchema.parse({
        id: 'draft_1',
        source: 'queue_gap',
        requestedCapability: 'Review tool manifests before execution',
        proposedAgentName: 'Tool Review Agent',
        roleBoundary: 'Review tool manifests and produce approval evidence only.',
        approvalState: 'needs_user_approval',
        createdAt: 4_000,
      }),
    ).toMatchObject({ requiredMemoryScopes: ['project'] })

    expect(
      ToolManifestContractSchema.parse({
        id: 'tool_1',
        name: 'filesystem-readonly',
        source: 'local',
        adapterBoundary: 'Runs through the approved tool router only.',
        risk: 'medium',
        healthCheck: 'Validate path allowlist before invocation.',
        owner: 'platform',
      }),
    ).toMatchObject({ source: 'local' })

    expect(
      GraphRunContractSchema.parse({
        id: 'graph_1',
        graphName: 'PlannerExecutorReview',
        plannerNode: 'planner',
        executorNodes: ['executor'],
        routerNode: 'tool-router',
        humanGateNodes: ['approval-gate'],
        status: 'ready',
        checkpointId: null,
      }),
    ).toMatchObject({ status: 'ready' })

    expect(
      CheckpointContractSchema.parse({
        id: 'checkpoint_1',
        runId: 'graph_1',
        stateVersion: 1,
        summary: 'Planner created an executable plan.',
        resumeCursor: null,
        createdAt: 5_000,
      }),
    ).toMatchObject({ stateVersion: 1 })

    expect(
      HandoffPacketSchema.parse({
        id: 'handoff_1',
        fromAgentId: 'planner_1',
        toAgentId: 'developer_1',
        taskId: 'ptsk_1',
        objective: 'Implement the contracted task board projection.',
        currentState: 'Plan approved; implementation can start.',
        stopCondition: 'Focused tests pass and evidence is attached.',
      }),
    ).toMatchObject({ taskId: 'ptsk_1' })
  })

  it('keeps the D8 first-slice scope and fixture schema-valid', () => {
    const scope = RoadmapFirstSliceScopeSchema.parse(ROADMAP_FIRST_SLICE_SCOPE)
    const fixture = RoadmapContractFixtureSchema.parse(ROADMAP_FIRST_SLICE_FIXTURE)

    expect(scope.route).toBe('/projects/[id]/tasks')
    expect(scope.excludedCapabilities).toContain('Nuwa agent creation runtime')
    expect(fixture.tasks).toHaveLength(3)
    expect(fixture.tasks.map((task) => task.column)).toEqual(['ready', 'running', 'review'])
    expect(fixture.checkpoint.artifactIds).toContain(fixture.artifact.id)
    expect(fixture.handoff.requiredEvidence[0]?.id).toBe(fixture.checkpoint.id)
  })
})
