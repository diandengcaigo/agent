import { describe, expect, it } from 'vitest'

import { buildCostBoundarySnapshot } from './cost-boundary-service'

describe('cost boundary service', () => {
  it('projects usage, budget, attribution, and lineage records from existing sources', () => {
    const snapshot = buildCostBoundarySnapshot(({
      scope: { organizationId: 'org-1', role: 'admin' },
      query: '',
      projects: [
        {
          project: {
            id: 'project-1',
            ownerId: 'org-1',
            name: 'Project One',
            goal: 'goal',
            status: 'EXECUTING',
            createdAt: 1,
            updatedAt: 20,
            version: 1,
          },
          conversationTitle: 'Conversation One',
          taskCount: 1,
          readyTaskCount: 1,
          blockedTaskCount: 0,
          runningTaskCount: 0,
          pendingApprovalCount: 0,
          eventCount: 1,
          latestEventAt: 20,
          artifactCount: 1,
        },
      ],
      selectedProject: {
        project: {
          id: 'project-1',
          ownerId: 'org-1',
          name: 'Project One',
          goal: 'goal',
          status: 'EXECUTING',
          createdAt: 1,
          updatedAt: 20,
          version: 1,
        },
        conversationTitle: 'Conversation One',
        taskCount: 1,
        readyTaskCount: 1,
        blockedTaskCount: 0,
        runningTaskCount: 0,
        pendingApprovalCount: 0,
        eventCount: 1,
        latestEventAt: 20,
        artifactCount: 1,
      },
      executionSnapshot: {
        scope: { organizationId: 'org-1', role: 'admin' },
        query: '',
        summary: {
          executions: 1,
          approvedExecutions: 1,
          blockedExecutions: 0,
          approvals: 1,
          artifacts: 1,
          evidence: 1,
          partners: 1,
        },
        partners: [],
        executions: [
          {
            id: 'execution-1',
            kind: 'dispatch',
            projectId: 'project-1',
            projectName: 'Project One',
            projectStatus: 'EXECUTING',
            conversationId: 'conv-1',
            taskId: 'task-1',
            taskTitle: 'Task One',
            taskStatus: 'READY',
            executionStatus: 'completed',
            approvalId: 'approval-1',
            approvalStatus: 'APPROVED',
            providerOrganizationId: 'org-provider',
            providerPartnerLabel: 'Partner One',
            revocationStatus: 'active',
            artifactCount: 1,
            evidenceCount: 1,
            createdAt: 10,
            updatedAt: 20,
            summary: 'Task One · completed · approval APPROVED',
          },
        ],
        approvals: [],
        artifacts: [
          {
            id: 'artifact-1',
            projectId: 'project-1',
            projectName: 'Project One',
            conversationId: 'conv-1',
            title: 'Artifact One',
            type: 'report',
            version: 1,
            parentArtifactId: null,
            provenanceStatus: 'linked',
            sourceReference: 'provenance:prov-1',
            sourceKind: 'agent_tool',
            createdByAgentId: 'agent-1',
            createdAt: 12,
          },
        ],
        evidence: [
          {
            id: 'evidence-1',
            kind: 'artifact_provenance',
            projectId: 'project-1',
            projectName: 'Project One',
            executionId: 'execution-1',
            approvalId: null,
            artifactId: 'artifact-1',
            taskId: 'task-1',
            runId: 'run-1',
            actorType: 'agent_tool',
            actorId: 'agent-1',
            sourceReference: 'artifact:artifact-1',
            summary: 'Verified artifact lineage',
            signatureStatus: 'attested',
            replayReference: 'run:run-1',
            createdAt: 12,
          },
        ],
        selectedExecution: null,
        selectedApproval: null,
        selectedArtifact: null,
        selectedEvidence: null,
        recovery: null,
        references: {
          partnerSources: [],
          runtimeSources: [],
          artifactSources: [],
          evidenceSources: [],
        },
      },
      commercialization: {
        scope: { organizationId: 'org-1', projectId: 'project-1', role: 'admin' },
        settlements: [],
        costs: {
          success: true,
          summary: {
            totalCostMicros: 125000,
            totalCostDisplay: '$0.125000',
            totalTokensInput: 10,
            totalTokensOutput: 20,
            totalTokens: 30,
            recordCount: 1,
          },
          costs: [
            {
              id: 'cost-1',
              projectId: 'project-1',
              provider: 'openai',
              model: 'gpt-4o',
              costMicros: 125000,
              currency: 'USD',
              timestamp: 20,
            },
          ],
        },
        budgets: {
          success: true,
          total: 1,
          budgets: [
            {
              id: 'bud-1',
              projectId: 'project-1',
              name: 'Budget One',
              limitDisplay: '$0.200000',
              usedDisplay: '$0.125000',
              usagePercent: 62.5,
              period: 'monthly',
              enabled: true,
            },
          ],
        },
        summary: {
          settlementCount: 0,
          issuedSettlementCount: 0,
          totalCostMicros: 125000,
          totalBudgetLimitMicros: 200000,
          totalBudgetUsedMicros: 125000,
          totalBudgetRemainingMicros: 75000,
          totalBudgetUsagePercent: 62.5,
        },
        lineage: [
          {
            id: 'audit-1',
            kind: 'audit',
            label: 'Budget patch',
            detail: 'budget:bud-1',
            createdAt: 20,
          },
        ],
      },
      approvals: [
        {
          id: 'approval-1',
          projectId: 'project-1',
          taskId: 'task-1',
          request: {
            approvedCapabilityId: 'cap-1',
            approvedCapabilityVersion: '1.0.0',
            providerOrganizationId: 'org-provider',
            providerPartnerLabel: 'Partner One',
          },
          status: 'APPROVED',
          decisionReason: 'Approved',
          resolvedBy: 'user-1',
          createdAt: 9,
          resolvedAt: 10,
        },
      ],
      partners: [
        {
          id: 'partner-1',
          organizationId: 'org-provider',
          name: 'Partner One',
          partnerType: 'external',
          status: 'ACTIVE',
          trustLevel: 'T2',
          sourceTrustDomainId: null,
          meshRouteId: null,
          contactRef: null,
          createdBy: 'user-1',
          trustPolicyVersion: null,
          evidenceSnapshotHash: null,
          trustDecision: 'PASS',
          trustDecisionReason: 'Matched',
          evidenceCount: 1,
          boundaryVersion: null,
          boundaryCount: 0,
          credentialStatus: 'active',
          credentialExpiresAt: null,
          active: true,
          reviewedAt: null,
          activatedAt: null,
          suspendedAt: null,
          revokedAt: null,
          createdAt: 1,
          updatedAt: 2,
        },
      ],
      selection: {
        executionId: 'execution-1',
        usageEventId: 'usage:execution-1',
        budgetId: 'bud-1',
        attributionId: 'attribution:cost-1',
        lineageId: 'lineage:usage:execution-1',
      },
    } as unknown as Parameters<typeof buildCostBoundarySnapshot>[0]))

    expect(snapshot.selectedProject?.project.id).toBe('project-1')
    expect(snapshot.usageEvents).toHaveLength(1)
    expect(snapshot.usageEvents[0]?.capabilityId).toBe('cap-1')
    expect(snapshot.usageEvents[0]?.bindingStatus).toBe('bound')
    expect(snapshot.usageEvents[0]?.budgetCheckStatus).toBe('accepted')
    expect(snapshot.usageEvents[0]?.measurementStatus).toBe('consistent')
    expect(snapshot.usageEvents[0]?.measurementIssues).toEqual([])
    expect(snapshot.budgetDecisions[0]?.decision).toBe('within_budget')
    expect(snapshot.budgetDecisions[0]?.budgetCheckStatus).toBe('accepted')
    expect(snapshot.budgetDecisions[0]?.measurementStatus).toBe('consistent')
    expect(snapshot.costAttributions[0]?.attributionStatus).toBe('verified')
    expect(snapshot.costAttributions[0]?.measurementStatus).toBe('consistent')
    expect(snapshot.costAttributions[0]?.calculationEvidenceRef).toContain('cost:cost-1')
    expect(snapshot.costAttributions[0]?.partnerId).toBe('partner-1')
    expect(snapshot.lineage[0]?.artifactRefs).toContain('artifact-1')
    expect(snapshot.lineage[0]?.auditRefs).toContain('audit:audit-1')
    expect(snapshot.lineage[0]?.chainRefs).toContain('usage:usage:execution-1')
    expect(snapshot.lineage[0]?.disputeStatus).toBe('traceable')
    expect(snapshot.lineage[0]?.disputeIssues).toEqual([])
    expect(snapshot.summary.totalCostMicros).toBe(125000)
    expect(snapshot.summary.totalUsageQuantity).toBeGreaterThan(0)
  })

  it('marks measurement and dispute states for incomplete bindings', () => {
    const snapshot = buildCostBoundarySnapshot(({
      scope: { organizationId: 'org-1', role: 'admin' },
      query: '',
      projects: [
        {
          project: {
            id: 'project-1',
            ownerId: 'org-1',
            name: 'Project One',
            goal: 'goal',
            status: 'EXECUTING',
            createdAt: 1,
            updatedAt: 20,
            version: 1,
          },
          conversationTitle: 'Conversation One',
          taskCount: 1,
          readyTaskCount: 1,
          blockedTaskCount: 0,
          runningTaskCount: 0,
          pendingApprovalCount: 0,
          eventCount: 1,
          latestEventAt: 20,
          artifactCount: 1,
        },
      ],
      selectedProject: {
        project: {
          id: 'project-1',
          ownerId: 'org-1',
          name: 'Project One',
          goal: 'goal',
          status: 'EXECUTING',
          createdAt: 1,
          updatedAt: 20,
          version: 1,
        },
        conversationTitle: 'Conversation One',
        taskCount: 1,
        readyTaskCount: 1,
        blockedTaskCount: 0,
        runningTaskCount: 0,
        pendingApprovalCount: 0,
        eventCount: 1,
        latestEventAt: 20,
        artifactCount: 1,
      },
      executionSnapshot: {
        scope: { organizationId: 'org-1', role: 'admin' },
        query: '',
        summary: {
          executions: 1,
          approvedExecutions: 1,
          blockedExecutions: 0,
          approvals: 1,
          artifacts: 1,
          evidence: 1,
          partners: 0,
        },
        partners: [],
        executions: [
          {
            id: 'execution-1',
            kind: 'dispatch',
            projectId: 'project-1',
            projectName: 'Project One',
            projectStatus: 'EXECUTING',
            conversationId: 'conv-1',
            taskId: 'task-1',
            taskTitle: 'Task One',
            taskStatus: 'READY',
            executionStatus: 'completed',
            approvalId: 'approval-1',
            approvalStatus: 'APPROVED',
            providerOrganizationId: 'org-provider',
            providerPartnerLabel: 'Partner One',
            revocationStatus: 'active',
            artifactCount: 1,
            evidenceCount: 1,
            createdAt: 10,
            updatedAt: 20,
            summary: 'Task One · completed · approval APPROVED',
          },
        ],
        approvals: [],
        artifacts: [
          {
            id: 'artifact-1',
            projectId: 'project-1',
            projectName: 'Project One',
            conversationId: 'conv-1',
            title: 'Artifact One',
            type: 'report',
            version: 1,
            parentArtifactId: null,
            provenanceStatus: 'linked',
            sourceReference: 'provenance:prov-1',
            sourceKind: 'agent_tool',
            createdByAgentId: 'agent-1',
            createdAt: 12,
          },
        ],
        evidence: [
          {
            id: 'evidence-1',
            kind: 'artifact_provenance',
            projectId: 'project-1',
            projectName: 'Project One',
            executionId: 'execution-1',
            approvalId: null,
            artifactId: 'artifact-1',
            taskId: 'task-1',
            runId: 'run-1',
            actorType: 'agent_tool',
            actorId: 'agent-1',
            sourceReference: 'artifact:artifact-1',
            summary: 'Verified artifact lineage',
            signatureStatus: 'attested',
            replayReference: 'run:run-1',
            createdAt: 12,
          },
        ],
        selectedExecution: null,
        selectedApproval: null,
        selectedArtifact: null,
        selectedEvidence: null,
        recovery: null,
        references: {
          partnerSources: [],
          runtimeSources: [],
          artifactSources: [],
          evidenceSources: [],
        },
      },
      commercialization: {
        scope: { organizationId: 'org-1', projectId: 'project-1', role: 'admin' },
        settlements: [],
        costs: {
          success: true,
          summary: {
            totalCostMicros: 125000,
            totalCostDisplay: '$0.125000',
            totalTokensInput: 10,
            totalTokensOutput: 20,
            totalTokens: 30,
            recordCount: 1,
          },
          costs: [
            {
              id: 'cost-1',
              projectId: 'project-1',
              provider: 'openai',
              model: 'gpt-4o',
              costMicros: 125000,
              currency: 'USD',
              timestamp: 20,
            },
          ],
        },
        budgets: {
          success: true,
          total: 1,
          budgets: [
            {
              id: 'bud-1',
              projectId: 'project-1',
              name: 'Budget One',
              limitDisplay: '$0.200000',
              usedDisplay: '$0.125000',
              usagePercent: 62.5,
              period: 'monthly',
              enabled: true,
            },
          ],
        },
        summary: {
          settlementCount: 0,
          issuedSettlementCount: 0,
          totalCostMicros: 125000,
          totalBudgetLimitMicros: 200000,
          totalBudgetUsedMicros: 125000,
          totalBudgetRemainingMicros: 75000,
          totalBudgetUsagePercent: 62.5,
        },
        lineage: [],
      },
      approvals: [],
      partners: [],
      selection: {
        executionId: 'execution-1',
        usageEventId: 'usage:execution-1',
        budgetId: 'bud-1',
        attributionId: 'attribution:cost-1',
        lineageId: 'lineage:usage:execution-1',
      },
    } as unknown as Parameters<typeof buildCostBoundarySnapshot>[0]))

    expect(snapshot.usageEvents[0]?.measurementStatus).toBe('review_required')
    expect(snapshot.usageEvents[0]?.measurementIssues.length).toBeGreaterThan(0)
    expect(snapshot.costAttributions[0]?.measurementStatus).toBe('review_required')
    expect(snapshot.lineage[0]?.disputeStatus).toBe('review_required')
    expect(snapshot.lineage[0]?.disputeIssues.length).toBeGreaterThan(0)
  })
})
