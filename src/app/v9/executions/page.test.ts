import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const service = vi.hoisted(() => ({
  getFederatedExecutionSnapshot: vi.fn(),
}))

vi.mock('@/server/v9/federated-execution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/federated-execution')>()
  return {
    ...actual,
    getFederatedExecutionSnapshot: service.getFederatedExecutionSnapshot,
  }
})

vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-org-id': 'org-wp3',
      'x-org-role': 'admin',
    }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement('a', { href, className }, children),
}))

import V9ExecutionsPage from './page'

describe('/v9/executions page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a locked gate when federation is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const html = renderToStaticMarkup(await V9ExecutionsPage({}))

    expect(html).toContain('Execution route is locked')
    expect(html).toContain('v8.federation.enabled')
    expect(html).toContain('OFF')
    expect(service.getFederatedExecutionSnapshot).not.toHaveBeenCalled()
  })

  it('renders the projection when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getFederatedExecutionSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-wp3', role: 'admin' },
      query: 'dispatch',
      summary: {
        executions: 1,
        approvedExecutions: 1,
        blockedExecutions: 0,
        approvals: 1,
        artifacts: 1,
        evidence: 1,
        partners: 1,
      },
      partners: [
        {
          id: 'partner-1',
          name: 'Partner One',
          status: 'APPROVED',
          trustLevel: 'T2',
          trustDecision: 'PASS',
          credentialStatus: 'active',
          evidenceCount: 2,
          boundaryVersion: 1,
          sourceVersion: 'v1',
          updatedAt: 2,
        },
      ],
      executions: [
        {
          id: 'dispatch:dispatch-1',
          kind: 'dispatch',
          projectId: 'project-1',
          projectName: 'Federated Project',
          projectStatus: 'active',
          conversationId: 'conv-1',
          taskId: 'task-1',
          taskTitle: 'Run analysis',
          taskStatus: 'RUNNING',
          executionStatus: 'running',
          approvalId: 'approval-1',
          approvalStatus: 'APPROVED',
          providerOrganizationId: 'org-provider',
          providerPartnerLabel: 'Partner One',
          revocationStatus: 'active',
          artifactCount: 1,
          evidenceCount: 2,
          createdAt: 14,
          updatedAt: 15,
          summary: 'Run analysis · running · approval APPROVED',
        },
      ],
      approvals: [
        {
          id: 'approval-1',
          projectId: 'project-1',
          projectName: 'Federated Project',
          taskId: 'task-1',
          taskTitle: 'Run analysis',
          status: 'APPROVED',
          riskLevel: 'medium',
          requestSummary: 'Approved execution request',
          providerOrganizationId: 'org-provider',
          providerPartnerLabel: 'Partner One',
          decisionReason: 'Approved',
          resolvedBy: 'approver-1',
          createdAt: 12,
          resolvedAt: 13,
        },
      ],
      artifacts: [
        {
          id: 'artifact-1',
          projectId: 'project-1',
          projectName: 'Federated Project',
          conversationId: 'conv-1',
          title: 'Execution report',
          type: 'report',
          version: 1,
          parentArtifactId: null,
          provenanceStatus: 'linked',
          sourceReference: 'provenance:prov-1',
          sourceKind: 'agent_tool',
          createdByAgentId: 'agent-1',
          createdAt: 16,
        },
      ],
      evidence: [
        {
          id: 'event:event-1',
          kind: 'task_event',
          projectId: 'project-1',
          projectName: 'Federated Project',
          executionId: 'dispatch-1',
          approvalId: null,
          artifactId: null,
          taskId: 'task-1',
          runId: 'run-child-1',
          actorType: 'agent',
          actorId: 'agent-1',
          sourceReference: 'corr-1',
          summary: 'Execution started',
          signatureStatus: 'not_applicable',
          replayReference: 'dispatch:dispatch-1',
          anomalyStatus: 'ok',
          createdAt: 19,
        },
      ],
      recovery: {
        id: 'recovery:project-1',
        projectId: 'project-1',
        projectName: 'Federated Project',
        executionId: 'dispatch:dispatch-1',
        generatedAt: 20,
        snapshot: {
          generatedAt: 20,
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
          failedTaskIds: [],
          pendingApprovalIds: ['approval-1'],
          latestEventOrdinal: 7,
        },
        checkpointCount: 1,
        decisionCount: 1,
        checkpoints: [
          {
            id: 'checkpoint-1',
            label: 'Recovery checkpoint',
            summary: 'Before replay',
            createdBy: 'user-1',
            createdAt: 21,
          },
        ],
        decisions: [
          {
            id: 'decision-1',
            action: 'requeue_failed_tasks',
            status: 'applied',
            actorId: 'user-1',
            reason: 'Retry after timeout',
            createdAt: 22,
          },
        ],
        replayReference: 'decision:decision-1',
      },
      selectedExecution: null,
      selectedApproval: null,
      selectedArtifact: null,
      selectedEvidence: null,
      references: {
        partnerSources: ['src/server/v8/federation/federation-service.ts'],
        runtimeSources: ['src/db/schema.ts#projects'],
        artifactSources: ['src/db/schema.ts#artifacts'],
        evidenceSources: ['src/db/schema.ts#task_events'],
      },
    })

    const html = renderToStaticMarkup(
      await V9ExecutionsPage({
        searchParams: Promise.resolve({
          q: 'dispatch',
          executionId: 'dispatch:dispatch-1',
        }),
      }),
    )

    expect(html).toContain('Federated Execution and Evidence Exchange')
    expect(html).toContain('Execution, approval, artifact, and evidence tabs')
    expect(html).toContain('Executions')
    expect(html).toContain('Approvals')
    expect(html).toContain('Artifacts')
    expect(html).toContain('Evidence')
    expect(html).toContain('Lineage')
    expect(html).toContain('Recovery')
    expect(html).toContain('Run analysis')
    expect(service.getFederatedExecutionSnapshot).toHaveBeenCalled()
  })
})
