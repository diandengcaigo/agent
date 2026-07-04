import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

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
  tempDir = await mkdtemp(path.join(tmpdir(), 'agenthub-maintenance-'))
  previousDataDir = process.env.AGENTHUB_DATA_DIR
  process.env.AGENTHUB_DATA_DIR = tempDir
  sqliteMem = new Database(path.join(tempDir, 'agenthub.db'))
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  seedValidationResidue(sqliteMem, tempDir)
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

describe('/api/paac/workspace-maintenance', () => {
  it('summarizes validation cleanup residue', async () => {
    const response = await GET(new NextRequest('http://localhost/api/paac/workspace-maintenance'))
    const body = (await response.json()) as {
      conversations: Array<{ id: string }>
      agents: Array<{ id: string }>
      directories: Array<{ path: string }>
      cleanupRunbookReady: boolean
      restorePreviewRouteReady: boolean
    }

    expect(response.status).toBe(200)
    expect(body.conversations.map((item) => item.id)).toEqual(['conv_smoke'])
    expect(body.agents.map((item) => item.id)).toEqual(['ag_smoke_writer'])
    expect(body.directories.length).toBeGreaterThan(0)
    expect(body.cleanupRunbookReady).toBe(true)
    expect(body.restorePreviewRouteReady).toBe(true)
  })

  it('applies validation cleanup and removes the residue only', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/paac/workspace-maintenance', {
        method: 'POST',
        body: JSON.stringify({ apply: true }),
      }),
    )
    const body = (await response.json()) as {
      applied: boolean
      deletedConversations: number
      deletedAgents: number
      deletedDirectories: number
    }

    expect(response.status).toBe(200)
    expect(body.applied).toBe(true)
    expect(body.deletedConversations).toBe(1)
    expect(body.deletedAgents).toBe(1)
    expect(body.deletedDirectories).toBeGreaterThanOrEqual(1)
    expect(existsInDb('conversations', sqliteMem, 'conv_keep')).toBe(true)
    expect(existsInDb('conversations', sqliteMem, 'conv_smoke')).toBe(false)
  })
})

function seedValidationResidue(sqlite: Database.Database, dataDir: string): void {
  const now = Date.now()
  seedAgent(sqlite, 'ag_smoke_writer', 'Smoke Writer', now)
  seedAgent(sqlite, 'ag_keep_writer', 'Keep Writer', now)
  seedConversation(sqlite, {
    id: 'conv_smoke',
    title: 'Real Provider Smoke openai',
    agentIds: ['ag_smoke_writer'],
    dataDir,
    now,
  })
  seedConversation(sqlite, {
    id: 'conv_keep',
    title: 'Product planning',
    agentIds: ['ag_keep_writer'],
    dataDir,
    now,
  })
  mkdirSync(path.join(dataDir, 'workspaces', 'conv_smoke'), { recursive: true })
  mkdirSync(path.join(dataDir, 'workspaces', 'conv_keep'), { recursive: true })
  mkdirSync(path.join(dataDir, 'deployments', 'dep_smoke123'), { recursive: true })
}

function seedAgent(
  sqlite: Database.Database,
  id: string,
  name: string,
  now: number,
): void {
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

function seedConversation(
  sqlite: Database.Database,
  args: {
    id: string
    title: string
    agentIds: string[]
    dataDir: string
    now: number
  },
): void {
  sqlite
    .prepare(
      `INSERT INTO conversations (
        id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids,
        archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      args.id,
      args.title,
      'group',
      JSON.stringify(args.agentIds),
      JSON.stringify([]),
      JSON.stringify([]),
      0,
      'review',
      1,
      args.now,
      args.now,
    )
  sqlite
    .prepare(
      `INSERT INTO workspaces (id, conversation_id, root_path, mode, bound_path, created_at) VALUES (?, ?, ?, 'sandbox', NULL, ?)`,
    )
    .run(
      `ws_${args.id}`,
      args.id,
      path.join(args.dataDir, 'workspaces', args.id),
      args.now,
    )
  sqlite
    .prepare(
      `INSERT INTO messages (id, conversation_id, role, parts, status, created_at) VALUES (?, ?, 'agent', ?, 'complete', ?)`,
    )
    .run(
      `msg_${args.id}`,
      args.id,
      JSON.stringify([
        { type: 'deploy_status', deployment: { id: 'dep_smoke123', previewPath: '/deployments/dep_smoke123' } },
      ]),
      args.now,
    )
}

function existsInDb(table: string, sqlite: Database.Database, id: string): boolean {
  const row = sqlite.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(id) as { id: string } | undefined
  return Boolean(row)
}
