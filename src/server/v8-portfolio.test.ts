import { describe, expect, it } from 'vitest'

import type { ProjectApprovalRow, ProjectRow, ProjectTaskDependencyRow, ProjectTaskRow } from '@/db/schema'

import { buildGoalPortfolioMermaid, buildGoalPortfolioSnapshot } from './v8-portfolio'

function makeProject(overrides: Partial<ProjectRow> & { id: string; name: string; goal: string }): ProjectRow {
  return {
    statusReason: null,
    primaryConversationId: null,
    workspaceId: null,
    ownerId: 'local-user',
    autonomyLevel: 1,
    budgetTokens: null,
    budgetCostMicros: null,
    spentTokens: 0,
    spentCostMicros: 0,
    version: 1,
    createdAt: 1,
    updatedAt: 1,
    status: 'DISCOVERY',
    ...overrides,
  }
}

function makeTask(overrides: Partial<ProjectTaskRow> & { id: string; projectId: string; title: string }): ProjectTaskRow {
  return {
    description: null,
    kind: 'implementation',
    assigneeAgentId: null,
    role: 'developer',
    acceptanceCriteria: '[]',
    expectedArtifacts: '[]',
    leaseOwner: null,
    leaseExpiresAt: null,
    version: 1,
    createdAt: 1,
    updatedAt: 1,
    completedAt: null,
    status: 'READY',
    ...overrides,
  }
}

function makeApproval(overrides: Partial<ProjectApprovalRow> & { id: string; projectId: string; status: ProjectApprovalRow['status'] }): ProjectApprovalRow {
  return {
    taskId: null,
    request: { action: 'review' },
    riskLevel: 'medium',
    resolvedBy: null,
    decisionReason: null,
    version: 1,
    createdAt: 1,
    resolvedAt: null,
    ...overrides,
  }
}

function makeDependency(overrides: Partial<ProjectTaskDependencyRow> & { taskId: string; dependsOnTaskId: string }): ProjectTaskDependencyRow {
  return {
    createdAt: 1,
    ...overrides,
  }
}

describe('v8 portfolio graph', () => {
  it('groups projects by goal and emits a task trace graph', () => {
    const projects = [
      makeProject({ id: 'prj-1', name: 'Portfolio Alpha', goal: 'Grow the guided onboarding run', status: 'EXECUTING', updatedAt: 20 }),
      makeProject({ id: 'prj-2', name: 'Portfolio Beta', goal: 'Grow the guided onboarding run', status: 'DISCOVERY', updatedAt: 10 }),
      makeProject({ id: 'prj-3', name: 'Support Cohort', goal: 'Stabilize support loops', status: 'PLANNING', updatedAt: 30 }),
    ]
    const tasks = [
      makeTask({ id: 'task-1', projectId: 'prj-1', title: 'Draft goal lane', createdAt: 1 }),
      makeTask({ id: 'task-2', projectId: 'prj-1', title: 'Link project execution', createdAt: 2, status: 'WAITING_DEPENDENCY' }),
      makeTask({ id: 'task-3', projectId: 'prj-2', title: 'Close the loop', createdAt: 3 }),
    ]
    const approvals = [
      makeApproval({ id: 'apr-1', projectId: 'prj-1', status: 'REQUESTED' }),
      makeApproval({ id: 'apr-2', projectId: 'prj-1', status: 'APPROVED' }),
      makeApproval({ id: 'apr-3', projectId: 'prj-3', status: 'REQUESTED' }),
    ]
    const dependencies = [
      makeDependency({ taskId: 'task-2', dependsOnTaskId: 'task-1' }),
    ]

    const snapshot = buildGoalPortfolioSnapshot({
      projects,
      tasks,
      dependencies,
      approvals,
      selectedProjectId: 'prj-1',
    })

    expect(snapshot.totals.goals).toBe(2)
    expect(snapshot.totals.programs).toBe(2)
    expect(snapshot.totals.projects).toBe(3)
    expect(snapshot.totals.tasks).toBe(3)
    expect(snapshot.selectedProject?.project.id).toBe('prj-1')
    expect(snapshot.goalGroups[0]?.programLabel).toContain('Program lane:')
    expect(snapshot.goalGroups[0]?.projects[0]?.approvalCount).toBeGreaterThanOrEqual(1)

    const mermaid = buildGoalPortfolioMermaid(snapshot)
    expect(mermaid).toContain('flowchart LR')
    expect(mermaid).toContain('Goal:')
    expect(mermaid).toContain('Program lane:')
    expect(mermaid).toContain('Project:')
    expect(mermaid).toContain('Task:')
  })
})
