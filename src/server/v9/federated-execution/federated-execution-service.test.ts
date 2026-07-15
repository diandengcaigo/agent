import { afterEach, describe, expect, it, vi } from 'vitest'

const dbMocks = vi.hoisted(() => ({
  projectsFindMany: vi.fn(),
  projectTasksFindMany: vi.fn(),
  projectApprovalsFindMany: vi.fn(),
  dispatchTasksFindMany: vi.fn(),
  artifactsFindMany: vi.fn(),
  artifactProvenanceFindMany: vi.fn(),
  taskEventsFindMany: vi.fn(),
}))

vi.mock('drizzle-orm', () => ({
  desc: vi.fn((value: unknown) => value),
  eq: vi.fn((left: unknown, right: unknown) => ({ left, right })),
  inArray: vi.fn((left: unknown, right: unknown) => ({ left, right })),
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      projects: { findMany: dbMocks.projectsFindMany },
      projectTasks: { findMany: dbMocks.projectTasksFindMany },
      projectApprovals: { findMany: dbMocks.projectApprovalsFindMany },
      dispatchTasks: { findMany: dbMocks.dispatchTasksFindMany },
      artifacts: { findMany: dbMocks.artifactsFindMany },
      artifactProvenance: { findMany: dbMocks.artifactProvenanceFindMany },
      taskEvents: { findMany: dbMocks.taskEventsFindMany },
    },
  },
  schema: {
    projects: { ownerId: 'ownerId', updatedAt: 'updatedAt', id: 'id', primaryConversationId: 'primaryConversationId' },
    projectTasks: { projectId: 'projectId', updatedAt: 'updatedAt' },
    projectApprovals: { projectId: 'projectId', createdAt: 'createdAt' },
    dispatchTasks: { conversationId: 'conversationId', updatedAt: 'updatedAt' },
    artifacts: { conversationId: 'conversationId', createdAt: 'createdAt' },
    artifactProvenance: { artifactId: 'artifactId', createdAt: 'createdAt' },
    taskEvents: { dispatchTaskRowId: 'dispatchTaskRowId', createdAt: 'createdAt' },
    agentSkills: { updatedAt: 'updatedAt' },
  },
}))

const federationMocks = vi.hoisted(() => ({
  listFederationPartners: vi.fn(),
}))

vi.mock('@/server/v8/federation', () => federationMocks)

const packMocks = vi.hoisted(() => ({
  listIndustryPackCatalogView: vi.fn(),
}))

vi.mock('@/server/v8/industry-packs', () => packMocks)

const recoveryMocks = vi.hoisted(() => ({
  getProjectRecoverySnapshot: vi.fn(),
  listProjectRecoveryHistory: vi.fn(),
}))

vi.mock('@/server/project-recovery-service', () => recoveryMocks)

import { getFederatedApprovalRecord, getFederatedArtifactRecord, getFederatedEvidenceRecord, getFederatedExecutionRecord, getFederatedExecutionSnapshot } from './federated-execution-service'

describe('federated execution service', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('projects execution, approval, artifact, and evidence records from existing sources', async () => {
    federationMocks.listFederationPartners.mockResolvedValue({
      partners: [
        {
          id: 'partner-1',
          organizationId: 'org-caller',
          name: 'Partner One',
          partnerType: 'external',
          status: 'APPROVED',
          trustLevel: 'T2',
          trustDecision: 'PASS',
          trustDecisionReason: 'Approved by policy',
          trustPolicyVersion: 'v1',
          evidenceCount: 2,
          boundaryVersion: 7,
          credentialStatus: 'active',
          sourceTrustDomainId: 'trust-1',
          meshRouteId: 'mesh-1',
          createdAt: 1,
          updatedAt: 2,
        },
      ],
    })

    packMocks.listIndustryPackCatalogView.mockResolvedValue({ catalog: [], installations: [] })
    recoveryMocks.getProjectRecoverySnapshot.mockResolvedValue({
      generatedAt: 17,
      taskCounts: {
        DRAFT: 0,
        READY: 0,
        WAITING_DEPENDENCY: 0,
        BLOCKED: 0,
        RUNNING: 1,
        REVIEW_REQUIRED: 0,
        COMPLETED: 0,
        FAILED: 0,
        CANCELLED: 0,
      },
      approvalCounts: {
        REQUESTED: 0,
        APPROVED: 1,
        REJECTED: 0,
        EXECUTED: 0,
        EXPIRED: 0,
        CANCELLED: 0,
      },
      outboxCounts: {
        pending: 0,
        dispatched: 0,
        failed: 0,
      },
      expiredLeaseTaskIds: ['task-1'],
      failedTaskIds: ['task-2'],
      pendingApprovalIds: ['approval-1'],
      latestEventOrdinal: 7,
    })
    recoveryMocks.listProjectRecoveryHistory.mockResolvedValue({
      checkpoints: [
        {
          id: 'checkpoint-1',
          projectId: 'project-1',
          label: 'Recovery checkpoint',
          summary: 'Before replay',
          snapshot: {},
          createdBy: 'user-1',
          createdAt: 21,
        },
      ],
      decisions: [
        {
          id: 'decision-1',
          projectId: 'project-1',
          checkpointId: 'checkpoint-1',
          action: 'requeue_failed_tasks',
          status: 'applied',
          actorId: 'user-1',
          reason: 'Retry after timeout',
          payload: {},
          createdAt: 22,
        },
      ],
    })
    dbMocks.projectsFindMany.mockResolvedValue([
      {
        id: 'project-1',
        name: 'Federated Project',
        status: 'active',
        ownerId: 'org-caller',
        primaryConversationId: 'conv-1',
        updatedAt: 20,
      },
    ])
    dbMocks.projectTasksFindMany.mockResolvedValue([
      {
        id: 'task-1',
        projectId: 'project-1',
        title: 'Run analysis',
        description: 'Analyze',
        status: 'RUNNING',
        kind: 'implementation',
        assigneeAgentId: null,
        role: 'developer',
        acceptanceCriteria: '[]',
        expectedArtifacts: '[]',
        leaseOwner: null,
        leaseExpiresAt: null,
        version: 1,
        createdAt: 10,
        updatedAt: 11,
        completedAt: null,
      },
    ])
    dbMocks.projectApprovalsFindMany.mockResolvedValue([
      {
        id: 'approval-1',
        projectId: 'project-1',
        taskId: 'task-1',
        status: 'APPROVED',
        riskLevel: 'medium',
        request: {
          providerOrganizationId: 'org-provider',
          providerPartnerLabel: 'Partner One',
          summary: 'Approved execution request',
          revocationStatus: 'active',
        },
        resolvedBy: 'approver-1',
        decisionReason: 'Approved',
        version: 1,
        createdAt: 12,
        resolvedAt: 13,
      },
    ])
    dbMocks.dispatchTasksFindMany.mockResolvedValue([
      {
        id: 'dispatch-1',
        conversationId: 'conv-1',
        parentRunId: 'run-parent-1',
        childRunId: 'run-child-1',
        taskId: 'task-1',
        agentId: null,
        planItem: { task: 'Run analysis' },
        currentState: 'running',
        stateVersion: 1,
        lastEventSequence: 1,
        createdAt: 14,
        updatedAt: 15,
      },
    ])
    dbMocks.artifactsFindMany.mockResolvedValue([
      {
        id: 'artifact-1',
        conversationId: 'conv-1',
        type: 'report',
        title: 'Execution report',
        content: { body: 'done' },
        version: 1,
        parentArtifactId: null,
        createdByAgentId: 'agent-1',
        createdAt: 16,
        updatedAt: 17,
      },
    ])
    dbMocks.artifactProvenanceFindMany.mockResolvedValue([
      {
        id: 'prov-1',
        artifactId: 'artifact-1',
        projectId: 'project-1',
        conversationId: 'conv-1',
        sourceKind: 'agent_tool',
        agentId: 'agent-1',
        runId: 'run-child-1',
        taskId: 'task-1',
        toolInvocationId: null,
        receipt: { summary: 'Verified artifact lineage' },
        createdAt: 18,
      },
    ])
    dbMocks.taskEventsFindMany.mockResolvedValue([
      {
        eventOrdinal: 1,
        id: 'event-1',
        conversationId: 'conv-1',
        dispatchTaskRowId: 'dispatch-1',
        runId: 'run-child-1',
        taskId: 'task-1',
        agentId: 'agent-1',
        sequence: 1,
        schemaVersion: 1,
        type: 'task.started',
        actorType: 'agent',
        actorId: 'agent-1',
        correlationId: 'corr-1',
        causationId: null,
        idempotencyKey: null,
        payload: { summary: 'Execution started' },
        createdAt: 19,
      },
    ])

    const snapshot = await getFederatedExecutionSnapshot(
      { organizationId: 'org-caller', role: 'admin' },
      {
        query: '',
        executionId: 'dispatch:dispatch-1',
        approvalId: 'approval-1',
        artifactId: 'artifact-1',
        evidenceId: 'event:event-1',
      },
    )

    expect(snapshot.summary.executions).toBe(1)
    expect(snapshot.summary.approvals).toBe(1)
    expect(snapshot.summary.artifacts).toBe(1)
    expect(snapshot.summary.evidence).toBe(2)
    expect(snapshot.partners[0]?.name).toBe('Partner One')
    expect(snapshot.selectedExecution?.id).toBe('dispatch:dispatch-1')
    expect(snapshot.selectedApproval?.id).toBe('approval-1')
    expect(snapshot.selectedArtifact?.id).toBe('artifact-1')
    expect(snapshot.selectedEvidence?.id).toBe('event:event-1')
    expect(snapshot.executions[0]?.providerOrganizationId).toBe('org-provider')
    expect(snapshot.executions[0]?.providerPartnerLabel).toBe('Partner One')
    expect(snapshot.recovery?.checkpointCount).toBe(1)
    expect(snapshot.recovery?.decisionCount).toBe(1)
    expect(snapshot.recovery?.replayReference).toBe('decision:decision-1')
    expect(snapshot.recovery?.snapshot.pendingApprovalIds).toEqual(['approval-1'])
    expect(snapshot.artifacts[0]?.returnStatus).toBe('accepted')
    expect(snapshot.artifacts[0]?.acceptedAt).toBe(18)
  })

  it('returns detail records by id', async () => {
    federationMocks.listFederationPartners.mockResolvedValue({ partners: [] })
    packMocks.listIndustryPackCatalogView.mockResolvedValue({ catalog: [], installations: [] })
    dbMocks.projectsFindMany.mockResolvedValue([])
    dbMocks.projectTasksFindMany.mockResolvedValue([])
    dbMocks.projectApprovalsFindMany.mockResolvedValue([])
    dbMocks.dispatchTasksFindMany.mockResolvedValue([])
    dbMocks.artifactsFindMany.mockResolvedValue([])
    dbMocks.artifactProvenanceFindMany.mockResolvedValue([])
    dbMocks.taskEventsFindMany.mockResolvedValue([])

    expect(await getFederatedExecutionRecord({ organizationId: 'org-caller', role: 'admin' }, 'missing')).toBeNull()
    expect(await getFederatedApprovalRecord({ organizationId: 'org-caller', role: 'admin' }, 'missing')).toBeNull()
    expect(await getFederatedArtifactRecord({ organizationId: 'org-caller', role: 'admin' }, 'missing')).toBeNull()
    expect(await getFederatedEvidenceRecord({ organizationId: 'org-caller', role: 'admin' }, 'missing')).toBeNull()
  })
})
