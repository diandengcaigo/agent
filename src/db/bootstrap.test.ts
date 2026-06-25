import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'

import { bootstrapDatabase } from './bootstrap'

describe('database bootstrap multi-agent fusion tables', () => {
  it('creates dispatch, task event, and pending handoff tables', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const rows = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[]

    expect(rows.map((row) => row.name)).toContain('dispatch_tasks')
    expect(rows.map((row) => row.name)).toContain('task_events')
    expect(rows.map((row) => row.name)).toContain('pending_handoffs')
  })

  it('creates agent workspace path allowlist column with empty default', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columns = sqlite.prepare('PRAGMA table_info(agents)').all() as {
      name: string
      dflt_value: string | null
    }[]
    const allowlistColumn = columns.find((column) => column.name === 'workspace_path_allowlist')
    const builtin = sqlite
      .prepare('SELECT workspace_path_allowlist FROM agents WHERE id = ?')
      .get('ag_orchestrator') as { workspace_path_allowlist: string }

    expect(allowlistColumn).toMatchObject({ name: 'workspace_path_allowlist' })
    expect(JSON.parse(builtin.workspace_path_allowlist)).toEqual([])
  })

  it('creates external MCP server tables and agent opt-in column with empty defaults', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[]
    const agentColumns = sqlite.prepare('PRAGMA table_info(agents)').all() as {
      name: string
      dflt_value: string | null
    }[]
    const mcpColumns = sqlite.prepare('PRAGMA table_info(mcp_servers)').all() as {
      name: string
    }[]
    const builtin = sqlite
      .prepare('SELECT mcp_server_ids FROM agents WHERE id = ?')
      .get('ag_orchestrator') as { mcp_server_ids: string }

    expect(tables.map((row) => row.name)).toContain('mcp_servers')
    expect(agentColumns.find((column) => column.name === 'mcp_server_ids')).toMatchObject({
      name: 'mcp_server_ids',
    })
    expect(mcpColumns.map((column) => column.name)).toEqual([
      'id',
      'name',
      'transport',
      'command',
      'args',
      'env',
      'url',
      'headers',
      'auth_type',
      'oauth_client_id',
      'oauth_client_secret',
      'oauth_scope',
      'trust',
      'enabled',
      'created_at',
    ])
    expect(JSON.parse(builtin.mcp_server_ids)).toEqual([])
  })

  it('creates AgentHub 2.0 tables and seeds builtin skills', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[]
    const tableNames = tables.map((row) => row.name)

    expect(tableNames).toEqual(expect.arrayContaining([
      'agent_skills',
      'project_memories',
      'session_retros',
      'cron_jobs',
      'webhook_subscriptions',
      'webhook_events',
      'review_cycles',
      'profiles',
      'notification_channels',
    ]))

    const convColumns = sqlite.prepare('PRAGMA table_info(conversations)').all() as {
      name: string
    }[]
    expect(convColumns.map((column) => column.name)).toEqual(expect.arrayContaining([
      'project_id',
      'auto_retro_enabled',
    ]))

    const skillCount = sqlite
      .prepare('SELECT COUNT(*) AS count FROM agent_skills')
      .get() as { count: number }
    const builtin = sqlite
      .prepare('SELECT skill_ids FROM agents WHERE id = ?')
      .get('ag_orchestrator') as { skill_ids: string }

    expect(skillCount.count).toBeGreaterThanOrEqual(15)
    expect(JSON.parse(builtin.skill_ids)).toEqual(expect.arrayContaining([
      'sk_task_decomposition',
      'sk_agent_selection',
      'sk_result_aggregation',
    ]))
  })

  it('creates AgentHub 2.0 table columns used by Drizzle service rows', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columnsFor = (table: string) =>
      sqlite.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]

    expect(columnsFor('agent_skills').map((column) => column.name)).toEqual([
      'id',
      'agent_id',
      'name',
      'description',
      'content',
      'trigger_keywords',
      'tags',
      'use_count',
      'success_rate',
      'last_used_at',
      'created_at',
      'updated_at',
    ])
    expect(columnsFor('project_memories').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'type',
      'content',
      'source',
      'source_session_id',
      'relevance_score',
      'created_at',
      'updated_at',
    ])
    expect(columnsFor('session_retros').map((column) => column.name)).toEqual([
      'id',
      'conversation_id',
      'project_id',
      'summary',
      'key_decisions',
      'artifact_ids',
      'pitfalls',
      'lessons_learned',
      'agent_performance',
      'created_at',
      'model_used',
      'token_usage',
    ])
    expect(columnsFor('cron_jobs').map((column) => column.name)).toEqual([
      'id',
      'name',
      'schedule',
      'prompt',
      'skill_ids',
      'agent_id',
      'conversation_id',
      'enabled',
      'last_run_at',
      'last_run_status',
      'next_run_at',
      'created_at',
      'updated_at',
    ])
    expect(columnsFor('webhook_subscriptions').map((column) => column.name)).toEqual([
      'id',
      'name',
      'path',
      'secret',
      'prompt',
      'skill_ids',
      'agent_id',
      'conversation_id',
      'enabled',
      'created_at',
    ])
    expect(columnsFor('webhook_events').map((column) => column.name)).toEqual([
      'id',
      'subscription_id',
      'payload',
      'status',
      'run_id',
      'created_at',
    ])
  })
})
