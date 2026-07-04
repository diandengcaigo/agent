import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createConversation } from '@/server/conversation-service'
import { createProject } from '@/server/project-service'

let sqliteMem: Database.Database
let tempDir: string
let previousDataDir: string | undefined

type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { GET, POST } from './route'

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'agenthub-workspaces-'))
  previousDataDir = process.env.AGENTHUB_DATA_DIR
  process.env.AGENTHUB_DATA_DIR = tempDir
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
})

afterEach(async () => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
  if (previousDataDir === undefined) {
    delete process.env.AGENTHUB_DATA_DIR
  } else {
    process.env.AGENTHUB_DATA_DIR = previousDataDir
  }
  await rm(tempDir, { recursive: true, force: true })
})

describe('/api/paac/workspaces', () => {
  it('summarizes and binds the primary conversation workspace to a project', async () => {
    seedAgent(sqliteMem, 'ag_1', 'Workspace Agent', Date.now())
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_1'],
      title: 'Workspace binding conversation',
    })
    const project = await createProject({
      name: 'Workspace project',
      goal: 'Bind the workspace',
      primaryConversationId: conversation.id,
    })

    const summaryResponse = await GET(
      new NextRequest(`http://localhost/api/paac/workspaces?projectId=${encodeURIComponent(project.id)}`),
    )
    const summaryBody = (await summaryResponse.json()) as {
      projectId: string
      workspacePresent: boolean
      workspaceBound: boolean
      resolvedWorkspaceId: string | null
      projectWorkspaceId: string | null
    }

    expect(summaryResponse.status).toBe(200)
    expect(summaryBody.projectId).toBe(project.id)
    expect(summaryBody.workspacePresent).toBe(true)
    expect(summaryBody.workspaceBound).toBe(false)
    expect(summaryBody.resolvedWorkspaceId).toBeTruthy()
    expect(summaryBody.projectWorkspaceId).toBeNull()

    const bindResponse = await POST(
      new NextRequest('http://localhost/api/paac/workspaces', {
        method: 'POST',
        body: JSON.stringify({ projectId: project.id }),
      }),
    )
    const bindBody = (await bindResponse.json()) as {
      project: { workspaceId: string | null; version: number }
      workspace: { id: string; mode: string }
      summary: { workspaceBound: boolean; resolvedWorkspaceId: string | null }
    }

    expect(bindResponse.status).toBe(200)
    expect(bindBody.project.workspaceId).toBe(bindBody.workspace.id)
    expect(bindBody.summary.workspaceBound).toBe(true)

    const projectRow = sqliteMem.prepare('SELECT workspace_id FROM projects WHERE id = ?').get(project.id) as {
      workspace_id: string | null
    }
    expect(projectRow.workspace_id).toBe(bindBody.workspace.id)
  })
})

function seedAgent(sqlite: Database.Database, id: string, name: string, now: number): void {
  sqlite
    .prepare(
      `INSERT INTO agents (
        id, name, avatar, description, capabilities, system_prompt,
        adapter_name, model_provider, model_id, api_key, api_base_url,
        tool_names, workspace_path_allowlist, mcp_server_ids, skill_ids,
        is_builtin, is_orchestrator, supports_vision, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      name,
      name.slice(0, 2).toUpperCase(),
      'test agent',
      JSON.stringify(['test']),
      'test',
      'mock',
      null,
      null,
      null,
      null,
      JSON.stringify([]),
      JSON.stringify([]),
      JSON.stringify([]),
      JSON.stringify([]),
      0,
      0,
      0,
      now,
    )
}
