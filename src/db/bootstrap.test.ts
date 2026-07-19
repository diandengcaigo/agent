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
      'oauth_redirect_uri',
      'oauth_state',
      'oauth_code_verifier',
      'oauth_tokens',
      'oauth_discovery_state',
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

  it('seeds the built-in FDS engineer with fds_sim tool and skill', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const fdsAgent = sqlite
      .prepare('SELECT tool_names, skill_ids FROM agents WHERE id = ?')
      .get('ag_fds_engineer') as { tool_names: string; skill_ids: string } | undefined
    const fdsSkill = sqlite
      .prepare('SELECT agent_id, trigger_keywords FROM agent_skills WHERE id = ?')
      .get('sk_fds_simulation') as { agent_id: string; trigger_keywords: string } | undefined

    expect(fdsAgent).toBeDefined()
    expect(JSON.parse(fdsAgent?.tool_names ?? '[]')).toEqual(expect.arrayContaining([
      'fds_sim',
      'fs_read',
      'fs_list',
    ]))
    expect(JSON.parse(fdsAgent?.skill_ids ?? '[]')).toContain('sk_fds_simulation')
    expect(fdsSkill).toMatchObject({ agent_id: 'ag_fds_engineer' })
    expect(JSON.parse(fdsSkill?.trigger_keywords ?? '[]')).toEqual(expect.arrayContaining([
      'FDS',
      'PyroSim',
      '火灾仿真',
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

  it('creates PAAC project domain tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[]
    const projectColumns = sqlite.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'projects'")
      .all() as { name: string }[]

    expect(tables.map((row) => row.name)).toContain('projects')
    expect(projectColumns.map((column) => column.name)).toEqual([
      'id',
      'name',
      'goal',
      'status',
      'status_reason',
      'primary_conversation_id',
      'workspace_id',
      'owner_id',
      'autonomy_level',
      'budget_tokens',
      'budget_cost_micros',
      'spent_tokens',
      'spent_cost_micros',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_projects_status_updated',
      'idx_projects_owner_updated',
    ]))
  })

  it('creates PAAC task domain tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const taskColumns = sqlite.prepare('PRAGMA table_info(project_tasks)').all() as {
      name: string
    }[]
    const dependencyColumns = sqlite.prepare('PRAGMA table_info(project_task_dependencies)').all() as {
      name: string
    }[]
    const taskIndexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'project_tasks'")
      .all() as { name: string }[]
    const dependencyIndexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'project_task_dependencies'")
      .all() as { name: string }[]

    expect(taskColumns.map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'title',
      'description',
      'status',
      'kind',
      'assignee_agent_id',
      'role',
      'acceptance_criteria',
      'expected_artifacts',
      'lease_owner',
      'lease_expires_at',
      'version',
      'created_at',
      'updated_at',
      'completed_at',
    ])
    expect(dependencyColumns.map((column) => column.name)).toEqual([
      'task_id',
      'depends_on_task_id',
      'created_at',
    ])
    expect(taskIndexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_project_tasks_project_status',
      'idx_project_tasks_lease',
    ]))
    expect(dependencyIndexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_project_task_dependencies',
      'idx_project_task_dependencies_depends_on',
    ]))
  })

  it('creates PAAC event and approval tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const eventColumns = sqlite.prepare('PRAGMA table_info(project_events)').all() as {
      name: string
    }[]
    const approvalColumns = sqlite.prepare('PRAGMA table_info(project_approvals)').all() as {
      name: string
    }[]
    const eventIndexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'project_events'")
      .all() as { name: string }[]
    const approvalIndexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'project_approvals'")
      .all() as { name: string }[]

    expect(eventColumns.map((column) => column.name)).toEqual([
      'event_ordinal',
      'id',
      'project_id',
      'task_id',
      'type',
      'actor_type',
      'actor_id',
      'idempotency_key',
      'payload',
      'created_at',
    ])
    expect(approvalColumns.map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'task_id',
      'status',
      'risk_level',
      'request',
      'resolved_by',
      'decision_reason',
      'version',
      'created_at',
      'resolved_at',
    ])
    expect(eventIndexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_project_events_project_ordinal',
      'uq_project_events_idempotency',
    ]))
    expect(approvalIndexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_project_approvals_project_status',
    ]))
  })

  it('creates review result table and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columns = sqlite.prepare('PRAGMA table_info(review_results)').all() as {
      name: string
    }[]
    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'review_results'")
      .all() as { name: string }[]

    expect(columns.map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'task_id',
      'run_id',
      'workspace_id',
      'branch_name',
      'commit_sha',
      'changed_files_json',
      'diff_summary',
      'test_result_artifact_id',
      'risk_notes',
      'status',
      'created_at',
      'decided_at',
      'decided_by',
    ])
    expect(indexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_review_results_project_created',
      'idx_review_results_task_status',
    ]))
  })

  it('creates worker registry tables', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const workerColumns = sqlite.prepare('PRAGMA table_info(worker_nodes)').all() as {
      name: string
    }[]
    const leaseColumns = sqlite.prepare('PRAGMA table_info(worker_leases)').all() as {
      name: string
    }[]

    expect(workerColumns.map((column) => column.name)).toEqual([
      'id',
      'name',
      'kind',
      'status',
      'endpoint',
      'cpu_percent',
      'memory_used_mb',
      'memory_total_mb',
      'capabilities',
      'current_task_id',
      'last_heartbeat_at',
      'created_at',
      'updated_at',
    ])
    expect(leaseColumns.map((column) => column.name)).toEqual([
      'id',
      'worker_id',
      'task_id',
      'project_id',
      'status',
      'acquired_at',
      'expires_at',
      'released_at',
      'created_at',
    ])
  })
})
