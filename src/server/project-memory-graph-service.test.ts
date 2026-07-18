import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'
import { createProjectTask } from '@/server/paac-task-service'
import { upsertMemory } from '@/server/project-memory-service'
import { ProjectMemoryNodeSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

vi.mock('@/server/audit-service', () => ({
  recordAuditEventOn: vi.fn(),
}))

import { getProjectMemoryGraph } from './project-memory-graph-service'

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

describe('project-memory-graph-service', () => {
  it('projects project memories, tasks, and events into scoped graph nodes', async () => {
    const project = await createProject({ name: 'WP5', goal: 'Project memory graph' })
    const task = await createProjectTask({ projectId: project.id, title: 'Remember decision' })
    await upsertMemory({
      projectId: project.id,
      type: 'decision',
      content: 'Project facts stay isolated by default.',
      source: 'user',
    })

    const graph = await getProjectMemoryGraph(project.id)

    expect(graph.sourceSummary.memoryCount).toBe(1)
    expect(graph.sourceSummary.taskCount).toBe(1)
    expect(graph.sourceSummary.eventCount).toBeGreaterThanOrEqual(1)
    expect(graph.nodes.map((node) => ProjectMemoryNodeSchema.parse(node))).toHaveLength(graph.nodes.length)
    expect(graph.nodes.every((node) => node.scope === 'project' && node.inheritedFromGlobal === false)).toBe(true)
    expect(graph.nodes.some((node) => node.id === `task:${task.id}`)).toBe(true)
  })
})
