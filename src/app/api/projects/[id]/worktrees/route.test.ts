import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { GET } from './route'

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

describe('/api/projects/[id]/worktrees', () => {
  it('returns the project worktree lifecycle summary', async () => {
    const now = Date.now()
    sqliteMem
      .prepare(
        `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('conv_project_a', 'Project A', 'single', '[]', '[]', '[]', 0, 'review', 1, now, now)

    const project = await createProject({
      name: 'Project A',
      goal: 'Track worktree lifecycle',
      primaryConversationId: 'conv_project_a',
    })

    const response = await GET(new Request(`http://localhost/api/projects/${project.id}/worktrees`), {
      params: Promise.resolve({ id: project.id }),
    })
    const body = (await response.json()) as {
      projectId: string
      projectName: string | null
      worktreeCount: number
      status: string
    }

    expect(response.status).toBe(200)
    expect(body.projectId).toBe(project.id)
    expect(body.projectName).toBe('Project A')
    expect(body.worktreeCount).toBe(0)
    expect(body.status).toBe('warn')
  })
})
