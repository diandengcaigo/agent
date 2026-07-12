import { describe, expect, it } from 'vitest'

import { buildControlledSelfImprovementSnapshot } from './improvement-service'
import type { ProjectWorkspaceListItem } from '@/server/project-workspace'

function makeProject(overrides: Partial<ProjectWorkspaceListItem> = {}): ProjectWorkspaceListItem {
  return {
    project: {
      id: 'prj_001',
      name: 'Planner tuning',
      goal: 'Reduce planning regressions',
      status: 'EXECUTING',
      statusReason: null,
      primaryConversationId: null,
      workspaceId: 'ws_001',
      ownerId: 'org_001',
      autonomyLevel: 2,
      budgetTokens: null,
      budgetCostMicros: null,
      spentTokens: 0,
      spentCostMicros: 0,
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    conversationTitle: 'Planner tuning run',
    taskCount: 3,
    readyTaskCount: 1,
    blockedTaskCount: 1,
    runningTaskCount: 1,
    pendingApprovalCount: 1,
    eventCount: 4,
    latestEventAt: Date.now(),
    artifactCount: 1,
    ...overrides,
  }
}

describe('buildControlledSelfImprovementSnapshot', () => {
  it('builds a controlled first POC trace with evaluation, approval, canary, and rollback', () => {
    const snapshot = buildControlledSelfImprovementSnapshot([makeProject(), makeProject({ project: { ...makeProject().project, id: 'prj_002', ownerId: 'org_002' } })])

    expect(snapshot.proposal.status).toBe('APPROVED')
    expect(snapshot.candidate.candidateVersion).toContain('1.1.0')
    expect(snapshot.evaluation.result).toBe('PASS')
    expect(snapshot.evaluation.candidateScore).toBeGreaterThan(snapshot.evaluation.baselineScore)
    expect(snapshot.approval.decision).toBe('APPROVE')
    expect(snapshot.canary.status).toBe('PASS')
    expect(snapshot.rollback.status).toBe('PASS')
    expect(snapshot.featureFlags.selfImprovement).toBe(false)
    expect(snapshot.lineage.map((node) => node.phase)).toEqual([
      'Suggestion',
      'Sandbox',
      'Eval',
      'Approval',
      'Canary',
      'Rollback',
    ])
  })
})
