import Database from 'better-sqlite3'
import { existsSync, mkdirSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'

import { buildValidationCleanupPlan, runValidationCleanup } from './validation-cleanup'

let tempDir: string

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'agenthub-cleanup-'))
})

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true })
})

describe('validation cleanup', () => {
  it('dry-runs validation conversations without deleting data', () => {
    const dbPath = path.join(tempDir, 'agenthub.db')
    const sqlite = seedCleanupFixture(dbPath, tempDir)

    const plan = buildValidationCleanupPlan(sqlite, { dataDir: tempDir, dbPath })

    expect(plan.conversations.map((item) => item.id)).toEqual(['conv_smoke'])
    expect(plan.agents.map((item) => item.id)).toEqual(['ag_smoke_writer'])
    expect(plan.directories.map((item) => item.reason).sort()).toEqual([
      'local_deployment',
      'sandbox_workspace',
    ])
    expect(count(sqlite, 'conversations')).toBe(2)

    sqlite.close()
  })

  it('applies cleanup only to matched validation data and generated directories', () => {
    const dbPath = path.join(tempDir, 'agenthub.db')
    const sqlite = seedCleanupFixture(dbPath, tempDir)
    sqlite.close()

    const result = runValidationCleanup({ dataDir: tempDir, dbPath, apply: true })

    expect(result.applied).toBe(true)
    expect(result.deletedConversations).toBe(1)
    expect(result.deletedAgents).toBe(1)
    expect(result.deletedDirectories).toBe(2)
    expect(existsSync(path.join(tempDir, 'workspaces', 'conv_smoke'))).toBe(false)
    expect(existsSync(path.join(tempDir, 'deployments', 'dep_smoke123'))).toBe(false)
    expect(existsSync(path.join(tempDir, 'workspaces', 'conv_keep'))).toBe(true)

    const verify = new Database(dbPath)
    expect(selectIds(verify, 'conversations')).toEqual(['conv_keep'])
    expect(selectIds(verify, 'agents')).toContain('ag_keep_writer')
    expect(selectIds(verify, 'agents')).not.toContain('ag_smoke_writer')
    verify.close()
  })

  it('keeps smoke agents referenced by non-cleaned conversations', () => {
    const dbPath = path.join(tempDir, 'agenthub.db')
    const sqlite = seedCleanupFixture(dbPath, tempDir)
    sqlite
      .prepare('UPDATE conversations SET agent_ids = ? WHERE id = ?')
      .run(JSON.stringify(['ag_smoke_writer']), 'conv_keep')
    sqlite.close()

    const result = runValidationCleanup({ dataDir: tempDir, dbPath, apply: true })

    expect(result.agents).toEqual([])
    const verify = new Database(dbPath)
    expect(selectIds(verify, 'agents')).toContain('ag_smoke_writer')
    verify.close()
  })
})

function seedCleanupFixture(dbPath: string, dataDir: string): Database.Database {
  const sqlite = new Database(dbPath)
  sqlite.pragma('foreign_keys = ON')
  bootstrapDatabase(sqlite)

  const now = 1_797_820_000_000
  insertAgent(sqlite, 'ag_smoke_writer', 'Smoke Writer', false, now)
  insertAgent(sqlite, 'ag_keep_writer', 'Keep Writer', false, now)
  insertConversation(sqlite, {
    id: 'conv_smoke',
    title: 'Real Provider Smoke openai 1797820000000',
    agentIds: ['ag_smoke_writer'],
    dataDir,
    now,
  })
  insertConversation(sqlite, {
    id: 'conv_keep',
    title: 'Product planning',
    agentIds: ['ag_keep_writer'],
    dataDir,
    now,
  })

  sqlite
    .prepare(
      `INSERT INTO messages (
        id, conversation_id, role, agent_id, parts, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      'msg_deploy',
      'conv_smoke',
      'agent',
      'ag_smoke_writer',
      JSON.stringify([
        {
          type: 'deploy_status',
          deployment: {
            id: 'dep_smoke123',
            artifactId: 'art_1',
            title: 'Smoke deployment',
            version: 1,
            previewPath: '/deployments/dep_smoke123',
            deploymentType: 'local_static',
            deploymentPath: '/deployments/dep_smoke123',
            status: 'ready',
            createdAt: now,
          },
        },
      ]),
      'complete',
      now,
    )

  mkdirSync(path.join(dataDir, 'workspaces', 'conv_smoke'), { recursive: true })
  mkdirSync(path.join(dataDir, 'workspaces', 'conv_keep'), { recursive: true })
  mkdirSync(path.join(dataDir, 'deployments', 'dep_smoke123'), { recursive: true })

  return sqlite
}

function insertAgent(
  sqlite: Database.Database,
  id: string,
  name: string,
  isBuiltin: boolean,
  now: number,
): void {
  sqlite
    .prepare(
      `INSERT INTO agents (
        id, name, avatar, description, capabilities, system_prompt,
        adapter_name, model_provider, model_id, api_key, api_base_url,
        tool_names, is_builtin, is_orchestrator, supports_vision, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      isBuiltin ? 1 : 0,
      0,
      0,
      now,
    )
}

function insertConversation(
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
        archived, fs_write_approval_mode, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      args.now,
      args.now,
    )
  sqlite
    .prepare(
      `INSERT INTO workspaces (
        id, conversation_id, root_path, mode, bound_path, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      `ws_${args.id}`,
      args.id,
      path.join(args.dataDir, 'workspaces', args.id),
      'sandbox',
      null,
      args.now,
    )
}

function count(sqlite: Database.Database, table: string): number {
  const row = sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number }
  return row.count
}

function selectIds(sqlite: Database.Database, table: string): string[] {
  return (sqlite.prepare(`SELECT id FROM ${table} ORDER BY id`).all() as { id: string }[]).map(
    (row) => row.id,
  )
}

