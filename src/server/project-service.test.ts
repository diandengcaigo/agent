import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  createProject,
  getProject,
  listProjects,
  transitionProject,
  updateProject,
} from './project-service'
import { listProjectEvents } from './paac-event-service'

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

describe('project-service', () => {
  it('creates a draft project and binds the primary conversation', async () => {
    sqliteMem
      .prepare(
        "INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, 'single', '[]', '[]', '[]', 0, 'review', 1, ?, ?)",
      )
      .run('conv_test', 'Project chat', 1, 1)

    const project = await createProject({
      name: ' Todo SaaS ',
      goal: ' Build a todo SaaS ',
      primaryConversationId: 'conv_test',
      autonomyLevel: 1,
      budgetTokens: 1000,
      budgetCostMicros: 5000000,
    })

    expect(project.id).toMatch(/^prj_/)
    expect(project.name).toBe('Todo SaaS')
    expect(project.goal).toBe('Build a todo SaaS')
    expect(project.status).toBe('DRAFT')
    expect(project.version).toBe(1)
    expect(project.spentTokens).toBe(0)
    expect(project.primaryConversationId).toBe('conv_test')

    const conversation = sqliteMem
      .prepare('SELECT project_id FROM conversations WHERE id = ?')
      .get('conv_test') as { project_id: string }
    expect(conversation.project_id).toBe(project.id)

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created'])
    expect(events[0]?.payload).toMatchObject({
      name: 'Todo SaaS',
      goal: 'Build a todo SaaS',
      primaryConversationId: 'conv_test',
    })
  })

  it('lists projects by recent update and reads by id', async () => {
    const nowSpy = vi.spyOn(Date, 'now')
    nowSpy.mockReturnValueOnce(1)
    const first = await createProject({ name: 'First', goal: 'One' })
    nowSpy.mockReturnValueOnce(2)
    const second = await createProject({ name: 'Second', goal: 'Two' })
    nowSpy.mockRestore()

    const projects = await listProjects()
    expect(projects.map((project) => project.id)).toEqual([second.id, first.id])
    await expect(getProject(first.id)).resolves.toMatchObject({ id: first.id, name: 'First' })
  })

  it('rejects stale metadata updates', async () => {
    const project = await createProject({ name: 'Original', goal: 'Goal' })

    const updated = await updateProject(project.id, {
      expectedVersion: 1,
      name: 'Updated',
      budgetTokens: 2000,
    })
    expect(updated.version).toBe(2)
    expect(updated.name).toBe('Updated')

    await expect(
      updateProject(project.id, { expectedVersion: 1, goal: 'stale' }),
    ).rejects.toThrow('PROJECT_VERSION_CONFLICT')

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created', 'project.updated'])
  })

  it('allows explicit legal transitions and rejects illegal transitions', async () => {
    const project = await createProject({ name: 'Lifecycle', goal: 'Goal' })

    const discovery = await transitionProject(project.id, {
      expectedVersion: 1,
      status: 'DISCOVERY',
      reason: 'requirements started',
    })
    expect(discovery.status).toBe('DISCOVERY')
    expect(discovery.statusReason).toBe('requirements started')

    await expect(
      transitionProject(project.id, { expectedVersion: 2, status: 'COMPLETED' }),
    ).rejects.toThrow('PROJECT_INVALID_TRANSITION')

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created', 'project.transitioned'])
  })
})
