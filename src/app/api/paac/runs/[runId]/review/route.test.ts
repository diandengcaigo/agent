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

import { GET, POST } from './route'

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

describe('/api/paac/runs/[runId]/review', () => {
  it('summarizes run evidence and supports takeover / release control', async () => {
    const now = Date.now()
    sqliteMem.prepare(
      `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, pinned_at, fs_write_approval_mode, project_id, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('conv_run_review', 'Run Review', 'single', '[]', '[]', '[]', 0, null, 'review', 'prj_run_review', 1, now, now)
    sqliteMem.prepare(
      `INSERT INTO projects (id, name, goal, status, status_reason, primary_conversation_id, workspace_id, owner_id, autonomy_level, budget_tokens, budget_cost_micros, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('prj_run_review', 'Run Review Project', 'Review run evidence', 'DRAFT', null, 'conv_run_review', null, 'local-user', 1, null, null, 0, 0, 1, now, now)
    sqliteMem.prepare(
      `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('ag_run_review', 'Run Reviewer', '🤖', 'Run review agent', '[]', 'You are reviewer', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)
    sqliteMem.prepare(
      `INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, error, parent_run_id, usage, started_at, finished_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('run_1', 'conv_run_review', 'ag_run_review', 'msg_1', 'complete', null, null, JSON.stringify({ inputTokens: 1, outputTokens: 2, cacheCreationTokens: 0, cacheReadTokens: 0 }), now, now + 1000)
    sqliteMem.prepare(
      `INSERT INTO dispatch_tasks (id, conversation_id, parent_run_id, child_run_id, task_id, agent_id, plan_item, current_state, state_version, last_event_sequence, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('dt_1', 'conv_run_review', 'run_1', 'run_1_child', 'task_1', 'ag_run_review', JSON.stringify({ task: 'build review', acceptanceCriteria: [] }), 'verifying', 1, 1, now, now)
    sqliteMem.prepare(
      `INSERT INTO task_events (id, conversation_id, dispatch_task_row_id, run_id, task_id, agent_id, sequence, schema_version, type, actor_type, actor_id, correlation_id, causation_id, idempotency_key, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      'tev_1',
      'conv_run_review',
      'dt_1',
      'run_1',
      'task_1',
      'ag_run_review',
      1,
      1,
      'result_submitted',
      'agent',
      'ag_run_review',
      'run_1',
      null,
      null,
      JSON.stringify({
        status: 'complete',
        summary: 'Review completed',
        filesChanged: [{ path: 'src/app.ts', action: 'modified' }],
        commandsRun: [{ command: 'pnpm test', exitCode: 0 }],
      }),
      now + 10,
    )
    sqliteMem.prepare(
      `INSERT INTO side_effect_ledger_entries (id, conversation_id, run_id, agent_id, kind, subject, idempotency_key, state, compensation_state, compensation_kind, request, created_at, updated_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      'sfx_1',
      'conv_run_review',
      'run_1',
      'ag_run_review',
      'command',
      'pnpm test',
      null,
      'applied',
      'none',
      'manual',
      JSON.stringify({ command: 'pnpm test' }),
      now,
      now,
      1,
    )

    const routeContext = { params: Promise.resolve({ runId: 'run_1' }) }

    const summaryResponse = await GET(new Request('http://localhost/api/paac/runs/run_1/review'), routeContext)
    const summary = (await summaryResponse.json()) as { runId: string; evidence: { fileChangeCount: number; commandCount: number } }
    expect(summaryResponse.status).toBe(200)
    expect(summary.runId).toBe('run_1')
    expect(summary.evidence.fileChangeCount).toBe(1)
    expect(summary.evidence.commandCount).toBe(1)

    const takeoverResponse = await POST(
      new Request('http://localhost/api/paac/runs/run_1/review', {
        method: 'POST',
        body: JSON.stringify({ action: 'takeover', ownerId: 'operator' }),
      }),
      routeContext,
    )
    expect(takeoverResponse.status).toBe(200)

    const releaseResponse = await POST(
      new Request('http://localhost/api/paac/runs/run_1/review', {
        method: 'POST',
        body: JSON.stringify({ action: 'release', ownerId: 'operator' }),
      }),
      routeContext,
    )
    expect(releaseResponse.status).toBe(200)
  })
})
