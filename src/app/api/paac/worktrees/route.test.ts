import { execFileSync } from 'node:child_process'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { bindPaacWorkspaceToProject } from '@/server/paac-workspace-manager'
import { createProject } from '@/server/project-service'

let sqliteMem: Database.Database
let repoRoot: string
let dataRoot: string

type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { DELETE, GET, POST } from './route'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })

  repoRoot = mkdtempSync(join(tmpdir(), 'agenthub-worktree-repo-'))
  dataRoot = mkdtempSync(join(tmpdir(), 'agenthub-worktree-data-'))
  process.env.AGENTHUB_DATA_DIR = dataRoot
  initGitRepo(repoRoot)
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
  rmSync(repoRoot, { recursive: true, force: true })
  rmSync(dataRoot, { recursive: true, force: true })
  delete process.env.AGENTHUB_DATA_DIR
})

describe('/api/paac/worktrees', () => {
  it('creates and removes a git worktree for a bound project workspace', async () => {
    const now = Date.now()
    sqliteMem.prepare(
      `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('conv_worktree_1', 'Worktree Project', 'single', '[]', '[]', '[]', 0, 'review', 1, now, now)

    const project = await createProject({
      name: 'Worktree Project',
      goal: 'Create a worktree',
      primaryConversationId: 'conv_worktree_1',
    })
    sqliteMem
      .prepare(
        `INSERT INTO workspaces (id, conversation_id, root_path, mode, bound_path, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('ws_worktree_1', 'conv_worktree_1', repoRoot, 'local', repoRoot, now)
    await bindPaacWorkspaceToProject(project.id)

    const summaryResponse = await GET(new Request(`http://localhost/api/paac/worktrees?projectId=${project.id}`))
    const summary = (await summaryResponse.json()) as { projectId: string; workspacePath: string | null; worktreeCount: number }
    expect(summaryResponse.status).toBe(200)
    expect(summary.projectId).toBe(project.id)
    expect(summary.workspacePath).toBe(repoRoot)
    expect(summary.worktreeCount).toBe(1)

    const worktreePath = join(dataRoot, 'worktrees', project.id, 'feature-1')
    const createResponse = await POST(
      new Request('http://localhost/api/paac/worktrees', {
        method: 'POST',
        body: JSON.stringify({
          projectId: project.id,
          branchName: 'feature/worktree-1',
          worktreePath,
        }),
      }),
    )
    const created = (await createResponse.json()) as {
      summary: { worktreeCount: number }
      createdWorktree: { path: string; branch: string | null } | null
    }

    expect(createResponse.status).toBe(201)
    expect(created.createdWorktree?.path).toBe(resolve(worktreePath))
    expect(created.summary.worktreeCount).toBe(2)
    expect(existsSync(worktreePath)).toBe(true)

    const deleteResponse = await DELETE(
      new Request('http://localhost/api/paac/worktrees', {
        method: 'DELETE',
        body: JSON.stringify({
          projectId: project.id,
          worktreePath,
        }),
      }),
    )
    const removed = (await deleteResponse.json()) as {
      summary: { worktreeCount: number }
      removedWorktree: string | null
    }

    expect(deleteResponse.status).toBe(200)
    expect(removed.removedWorktree).toBe(worktreePath)
    expect(removed.summary.worktreeCount).toBe(1)
    expect(existsSync(worktreePath)).toBe(false)
  })
})

function initGitRepo(root: string): void {
  execFileSync('git', ['init'], { cwd: root, stdio: 'ignore' })
  writeFileSync(join(root, 'README.md'), '# worktree test\n', 'utf8')
  execFileSync('git', ['add', 'README.md'], { cwd: root, stdio: 'ignore' })
  execFileSync('git', ['-c', 'user.name=Codex', '-c', 'user.email=codex@example.com', 'commit', '-m', 'init'], {
    cwd: root,
    stdio: 'ignore',
  })
  mkdirSync(join(root, '.agenthub-data'), { recursive: true })
}
