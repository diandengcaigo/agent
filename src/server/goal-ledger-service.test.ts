import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject, transitionProject } from '@/server/project-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  createGoalIntent,
  detectGoalDrift,
  getGoalGraph,
  rewriteGoalIntent,
} from './goal-ledger-service'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('goal-ledger-service', () => {
  it('detects drift, rewrites goals, and keeps the graph linked', async () => {
    const project = await createProject({ name: 'Goal graph', goal: 'Ship v1' })

    const root = await createGoalIntent(project.id, {
      title: 'Ship v1',
      description: 'Deliver the first production-ready slice',
      expectedProjectStatus: 'DRAFT',
      expectedSignals: ['project.created', 'initial tasks defined'],
      evidence: ['project.created'],
    })

    const clean = await detectGoalDrift(project.id)
    expect(clean.driftState).toBe('clean')
    expect(clean.activeGoals).toBe(1)

    await transitionProject(project.id, {
      expectedVersion: 1,
      status: 'PLANNING',
      reason: 'planning started',
    })

    const drifted = await detectGoalDrift(project.id)
    expect(drifted.driftState).toBe('drifted')
    expect(drifted.blockers[0]).toContain('expects DRAFT but project is PLANNING')

    const rewritten = await rewriteGoalIntent(root.id, {
      title: 'Ship v1 planning phase',
      description: 'Align the goal to the PLANNING phase',
      expectedProjectStatus: 'PLANNING',
      expectedSignals: ['planning checklist ready'],
      evidence: ['transitionProject PLANNING'],
      reason: 'scope moved from draft to planning',
    })

    expect(rewritten.status).toBe('active')
    const graph = await getGoalGraph(project.id)
    expect(graph.nodes).toHaveLength(2)
    expect(graph.summary.driftState).toBe('clean')
    expect(graph.nodes.find((node) => node.goal.id === root.id)?.outgoing.map((edge) => edge.relation)).toContain('supersedes')
  })

  it('rejects rewrites when the goal does not belong to the route project', async () => {
    const project = await createProject({ name: 'Goal graph', goal: 'Ship v1' })
    const otherProject = await createProject({ name: 'Other', goal: 'Isolation check' })

    const root = await createGoalIntent(project.id, {
      title: 'Ship v1',
      description: 'Deliver the first production-ready slice',
      expectedProjectStatus: 'DRAFT',
      expectedSignals: ['project.created'],
      evidence: ['project.created'],
    })

    await expect(
      rewriteGoalIntent(
        root.id,
        {
          title: 'Ship v1 planning phase',
          description: 'Align the goal to the PLANNING phase',
          expectedProjectStatus: 'PLANNING',
          expectedSignals: ['planning checklist ready'],
          evidence: ['transitionProject PLANNING'],
          reason: 'scope moved from draft to planning',
        },
        otherProject.id,
      ),
    ).rejects.toThrow('Goal not found')
  })
})
