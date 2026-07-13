import { describe, expect, it, beforeEach } from 'vitest'

import { resetMemoryFabric, seedMemoryFromProjects, buildMemorySnapshot, createMemory, deleteMemory, getMemoryLineage, reviseMemory, resolveConflict, searchMemories } from './memory-fabric'

function project(id: string, ownerId = 'org-1') {
  return {
    project: {
      id,
      name: `Project ${id}`,
      goal: `Goal ${id}`,
      status: 'EXECUTING' as const,
      statusReason: null,
      primaryConversationId: null,
      workspaceId: 'ws_1',
      ownerId,
      autonomyLevel: 2,
      budgetTokens: null,
      budgetCostMicros: null,
      spentTokens: 0,
      spentCostMicros: 0,
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    conversationTitle: null,
    taskCount: 2,
    readyTaskCount: 1,
    blockedTaskCount: 1,
    runningTaskCount: 0,
    pendingApprovalCount: 1,
    eventCount: 2,
    latestEventAt: Date.now(),
    artifactCount: 0,
  }
}

describe('memory-fabric', () => {
  beforeEach(() => {
    resetMemoryFabric()
  })

  it('seeds, searches, revises, resolves, and deletes org memory with lineage', () => {
    seedMemoryFromProjects('org-1', [project('p1'), project('p2')])
    const snapshot = buildMemorySnapshot('org-1', 'member', 'execution experience', [project('p1'), project('p2')])

    expect(snapshot.totalMemories).toBeGreaterThan(0)
    expect(snapshot.searchResults.length).toBeGreaterThan(0)

    const record = createMemory({
      organizationId: 'org-1',
      memoryType: 'fact',
      title: 'Observed failure',
      content: 'A task failed because the approval gate was missing evidence.',
      sourceType: 'retro',
      sourceId: 'retro-1',
      sourceEvidenceRefs: ['retro:1'],
      createdBy: 'user-1',
    })

    const revised = reviseMemory('org-1', record.id, {
      content: 'A task failed because the approval gate was missing evidence and rollback was not rehearsed.',
      transformation: 'add rollback context',
      createdBy: 'user-1',
    }, 'member')

    expect(revised.version).toBe(2)
    expect(getMemoryLineage('org-1', record.id, 'member')).toHaveLength(2)

    const conflictResolved = resolveConflict('org-1', record.id, {
      decision: 'keep-current',
      reason: 'current version is accurate',
      createdBy: 'user-1',
    }, 'member')

    expect(conflictResolved.status).toBe('ACTIVE')

    const deleted = deleteMemory('org-1', record.id, 'admin', 'user-2')
    expect(deleted.status).toBe('DELETED')
    expect(searchMemories({ organizationId: 'org-1', role: 'member', query: 'rollback' }).every((item) => item.id !== record.id)).toBe(true)
  })

  it('filters cross-org memories before ranking', () => {
    createMemory({
      organizationId: 'org-1',
      memoryType: 'lesson',
      title: 'Org one lesson',
      content: 'Visible only inside org one.',
      sourceType: 'retro',
      sourceId: 'r1',
      sourceEvidenceRefs: ['org-1'],
      createdBy: 'user-1',
    })
    createMemory({
      organizationId: 'org-2',
      memoryType: 'lesson',
      title: 'Org two lesson',
      content: 'Visible only inside org two.',
      sourceType: 'retro',
      sourceId: 'r2',
      sourceEvidenceRefs: ['org-2'],
      createdBy: 'user-2',
    })

    const results = searchMemories({ organizationId: 'org-1', role: 'member', query: 'visible' })
    expect(results).toHaveLength(1)
    expect(results[0]?.organizationId).toBe('org-1')
  })
})
