import { describe, expect, it } from 'vitest'

import { buildWorkspaceTimeline, buildWorkspaceViewModel } from './index'

describe('workspace service', () => {
  it('builds a unified view model with permission-aware summary data', () => {
    const view = buildWorkspaceViewModel({
      organizationId: 'org-1',
      role: 'viewer',
      featureFlags: {
        enabled: true,
        approvals: true,
        artifacts: true,
        recovery: true,
        timeline: true,
      },
      projectOptions: [{ id: 'proj-1', name: 'Project 1', status: 'PLANNING', version: 2 }],
      selectedProject: {
        project: {
          id: 'proj-1',
          name: 'Project 1',
          goal: 'Ship Project 1',
          status: 'PLANNING',
          statusReason: null,
          primaryConversationId: 'conv-1',
          workspaceId: null,
          ownerId: 'org-1',
          autonomyLevel: 1,
          budgetTokens: null,
          budgetCostMicros: null,
          spentTokens: 0,
          spentCostMicros: 0,
          version: 2,
          createdAt: 1,
          updatedAt: 2,
        },
        conversation: null,
        conversationTitle: null,
        conversationAgentIds: [],
        agentNames: [],
      },
      tasks: [],
      approvals: [],
      artifacts: [],
      recovery: {
        generatedAt: 1,
        taskCounts: {},
        approvalCounts: {},
        outboxCounts: {},
        expiredLeaseTaskIds: [],
        failedTaskIds: [],
        pendingApprovalIds: [],
        latestEventOrdinal: null,
        checkpoints: [],
        decisions: [],
      },
      timeline: [],
    })

    expect(view.summary.projectCount).toBe(1)
    expect(view.permissions.canReview).toBe(false)
    expect(view.permissions.canRecover).toBe(false)
    expect(view.selectedProjectId).toBe('proj-1')
  })

  it('sorts timeline entries from newest to oldest', () => {
    const timeline = buildWorkspaceTimeline({
      projectId: 'proj-1',
      projectEvents: [
        { id: 'pe-1', type: 'project.completed', actorType: 'system', actorId: null, payload: { title: 'Completed' }, createdAt: 10 },
        { id: 'pe-2', type: 'project.started', actorType: 'system', actorId: null, payload: { title: 'Started' }, createdAt: 20 },
      ],
      auditEvents: [
        {
          id: 'ae-1',
          projectId: 'proj-1',
          entityType: 'project',
          entityId: 'proj-1',
          action: 'updated',
          actorId: null,
          metadata: '{"title":"Updated"}',
          eventOrdinal: 1,
          createdAt: 15,
        },
      ],
      checkpoints: [
        { id: 'chk-1', label: 'checkpoint', summary: 'Saved', createdAt: 12, createdBy: 'local-user' },
      ],
      decisions: [
        { id: 'dec-1', action: 'requeue_failed_tasks', status: 'applied', actorId: 'local-user', reason: 'retry', createdAt: 13, payload: {} },
      ],
    })

    expect(timeline[0]?.id).toBe('project:pe-2')
    expect(timeline[0]?.kind).toBe('project_event')
    expect(timeline.at(-1)?.kind).toBe('project_event')
  })
})
