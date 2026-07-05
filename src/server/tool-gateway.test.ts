import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'
import type { ToolDef } from '@/server/tools/types'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { executeToolInvocation } from './tool-gateway'
import { listToolInvocationsByProject } from './tool-invocation-service'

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

describe('tool-gateway', () => {
  it('records successful tool execution with hashes and receipt data', async () => {
    const conversationId = seedConversation('conv_tool_success')
    const agentId = seedAgent('ag_tool_success')
    const project = await createProject({
      name: 'Tool Gateway',
      goal: 'Track tool invocations',
      primaryConversationId: conversationId,
    })

    const tool: ToolDef = {
      name: 'fake_tool',
      description: 'fake',
      parameters: {},
      handler: async () => ({ ok: true, value: { message: 'done', count: 2 } }),
    }

    const result = await executeToolInvocation(
      'fake_tool',
      { nested: { beta: 2, alpha: 1 } },
      {
        conversationId,
        workspacePath: '/tmp/workspace',
        agentId,
        runId: 'run_tool_success',
        abortSignal: new AbortController().signal,
      },
      { resolveTool: () => tool },
    )

    expect(result).toEqual({ ok: true, value: { message: 'done', count: 2 } })

    const rows = await listToolInvocationsByProject(project.id, 10)
    expect(rows).toHaveLength(1)
    const row = rows[0]
    expect(row).toBeDefined()
    expect(row).toMatchObject({
      projectId: project.id,
      conversationId,
      runId: 'run_tool_success',
      agentId,
      toolName: 'fake_tool',
      status: 'complete',
      riskLevel: 'low',
    })
    expect(row!.inputHash).toMatch(/^[0-9a-f]{64}$/)
    expect(row!.outputHash).toMatch(/^[0-9a-f]{64}$/)
    expect(row!.receipt).toMatchObject({
      invocationId: row!.id,
      toolName: 'fake_tool',
      status: 'complete',
      approvalRequired: false,
      sideEffectClass: 'unknown',
    })
  })

  it('records failed tool execution details when the handler throws', async () => {
    const conversationId = seedConversation('conv_tool_failure')
    const agentId = seedAgent('ag_tool_failure')
    await createProject({
      name: 'Tool Gateway Failure',
      goal: 'Track failed invocations',
      primaryConversationId: conversationId,
    })

    const tool: ToolDef = {
      name: 'failing_tool',
      description: 'fake',
      parameters: {},
      handler: async () => {
        throw new Error('boom')
      },
    }

    const result = await executeToolInvocation(
      'failing_tool',
      { alpha: 1 },
      {
        conversationId,
        workspacePath: '/tmp/workspace',
        agentId,
        runId: 'run_tool_failure',
        abortSignal: new AbortController().signal,
      },
      { resolveTool: () => tool },
    )

    expect(result).toEqual({ ok: false, error: 'boom' })

    const failureRow = sqliteMem
      .prepare('SELECT * FROM tool_invocations WHERE run_id = ?')
      .get('run_tool_failure') as { status: string; error_json: string | null; receipt: string | null }
    expect(failureRow.status).toBe('failed')
    expect(JSON.parse(failureRow.error_json ?? '{}')).toMatchObject({ name: 'Error', message: 'boom' })
    expect(JSON.parse(failureRow.receipt ?? '{}')).toMatchObject({
      toolName: 'failing_tool',
      status: 'failed',
    })
  })
})

function seedConversation(id: string): string {
  const now = Date.now()
  sqliteMem
    .prepare(
      `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at)
       VALUES (?, ?, 'single', '[]', '[]', '[]', 0, 'review', 1, ?, ?)`,
    )
    .run(id, 'Tool Gateway', now, now)
  return id
}

function seedAgent(id: string): string {
  const now = Date.now()
  sqliteMem
    .prepare(
      `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, model_provider, model_id, api_key, api_base_url, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, '[]', '[]', ?)`,
    )
    .run(
      id,
      'Tool Agent',
      '🤖',
      'Test agent',
      '[]',
      'Test prompt',
      'custom',
      null,
      null,
      null,
      null,
      '[]',
      '[]',
      now,
    )
  return id
}
