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
    expect(rows.map((row) => row.name)).toContain('workflow_migrations')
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

  it('creates agent lifecycle subjects and events tables', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const subjectColumns = sqlite.prepare('PRAGMA table_info(agent_lifecycle_subjects)').all() as {
      name: string
    }[]
    const eventColumns = sqlite.prepare('PRAGMA table_info(agent_lifecycle_events)').all() as {
      name: string
    }[]
    const subjectIndexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'agent_lifecycle_subjects'")
      .all() as { name: string }[]
    const eventIndexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'agent_lifecycle_events'")
      .all() as { name: string }[]

    expect(subjectColumns.map((column) => column.name)).toEqual([
      'id',
      'subject_type',
      'name',
      'description',
      'parent_id',
      'owner_id',
      'status',
      'current_version',
      'state_transfer_bundle',
      'created_at',
      'updated_at',
    ])
    expect(eventColumns.map((column) => column.name)).toEqual([
      'event_ordinal',
      'id',
      'subject_id',
      'subject_type',
      'event_type',
      'from_status',
      'to_status',
      'actor_id',
      'reason',
      'evidence',
      'state_transfer_bundle',
      'created_at',
    ])
    expect(subjectIndexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_agent_lifecycle_subject_type_status',
      'idx_agent_lifecycle_subject_parent',
    ]))
    expect(eventIndexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_agent_lifecycle_events_idempotency',
      'idx_agent_lifecycle_events_subject_ordinal',
      'idx_agent_lifecycle_events_type_created',
    ]))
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
      'worker_nodes',
      'project_memories',
      'session_retros',
      'workflow_migrations',
      'goal_intents',
      'goal_links',
      'goal_drift_events',
      'world_state_items',
      'workflow_ownerships',
      'workflow_ownership_events',
      'global_admission_requests',
      'epistemic_ledger_entries',
      'epistemic_calibration_events',
      'service_catalog_entries',
      'service_catalog_bindings',
      'agent_lifecycle_subjects',
      'agent_lifecycle_events',
      'workload_identity_envelopes',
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

    const workerColumns = sqlite.prepare('PRAGMA table_info(worker_nodes)').all() as {
      name: string
    }[]
    expect(workerColumns.map((column) => column.name)).toEqual([
      'id',
      'name',
      'status',
      'capability_tags',
      'lease_owner',
      'heartbeat_at',
      'notes',
      'created_at',
      'updated_at',
    ])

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

  it('is idempotent when bootstrap runs more than once on the same database', () => {
    const sqlite = new Database(':memory:')

    expect(() => bootstrapDatabase(sqlite)).not.toThrow()

    const builtinAgentsBefore = sqlite
      .prepare('SELECT id FROM agents WHERE is_builtin = 1 ORDER BY id')
      .all() as { id: string }[]
    const builtinSkillsBefore = sqlite
      .prepare('SELECT id FROM agent_skills ORDER BY id')
      .all() as { id: string }[]

    expect(() => bootstrapDatabase(sqlite)).not.toThrow()

    const builtinAgentsAfter = sqlite
      .prepare('SELECT id FROM agents WHERE is_builtin = 1 ORDER BY id')
      .all() as { id: string }[]
    const builtinSkillsAfter = sqlite
      .prepare('SELECT id FROM agent_skills ORDER BY id')
      .all() as { id: string }[]

    expect(builtinAgentsAfter).toEqual(builtinAgentsBefore)
    expect(builtinSkillsAfter).toEqual(builtinSkillsBefore)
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
    expect(columnsFor('project_memory_governance').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'memory_id',
      'status',
      'reason',
      'revoked_by',
      'expires_at',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(columnsFor('durable_workflow_instances').map((column) => column.name)).toEqual([
      'id',
      'conversation_id',
      'run_id',
      'workflow_name',
      'status',
      'lease_owner',
      'lease_expires_at',
      'heartbeat_at',
      'recovery_cursor',
      'last_signal',
      'error',
      'version',
      'created_at',
      'updated_at',
      'finished_at',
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
    expect(columnsFor('workflow_migrations').map((column) => column.name)).toEqual([
      'id',
      'conversation_id',
      'source_run_id',
      'source_workflow_id',
      'target_run_id',
      'target_workflow_name',
      'target_agent_id',
      'strategy',
      'status',
      'state_transfer_bundle',
      'reason',
      'error',
      'version',
      'created_at',
      'updated_at',
      'applied_at',
      'finished_at',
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

  it('creates PAAC team charter tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const charterColumns = sqlite.prepare('PRAGMA table_info(team_charters)').all() as {
      name: string
    }[]
    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'team_charters'")
      .all() as { name: string }[]

    expect(charterColumns.map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'team_name',
      'mission',
      'outcome_contract',
      'owner_id',
      'authority_summary',
      'capability_coverage',
      'exit_criteria',
      'readiness_status',
      'readiness_reason',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_team_charters_readiness',
    ]))
    expect(indexes.some((index) => index.name.startsWith('sqlite_autoindex_team_charters_'))).toBe(true)
  })

  it('creates PAAC decision ledger tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columns = sqlite.prepare('PRAGMA table_info(decision_ledger_entries)').all() as {
      name: string
    }[]
    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'decision_ledger_entries'")
      .all() as { name: string }[]

    expect(columns.map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'title',
      'category',
      'authority_boundary',
      'owner_id',
      'risk_level',
      'evidence',
      'rollback_plan',
      'escalation_tier',
      'decision_status',
      'decision_reason',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_decision_ledger_project_created',
      'idx_decision_ledger_project_risk',
    ]))
  })

  it('creates PAAC goal ledger tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columnsFor = (table: string) =>
      sqlite.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
    const indexesFor = (table: string) =>
      sqlite
        .prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = '${table}'`)
        .all() as { name: string }[]

    expect(columnsFor('goal_intents').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'parent_goal_id',
      'rewrite_of_goal_id',
      'title',
      'description',
      'kind',
      'status',
      'expected_project_status',
      'expected_signals',
      'evidence',
      'version',
      'created_at',
      'updated_at',
      'superseded_at',
      'resolved_at',
    ])
    expect(indexesFor('goal_intents').map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_goal_intents_project_status',
      'idx_goal_intents_project_created',
      'uq_goal_intents_rewrite_of',
    ]))

    expect(columnsFor('goal_links').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'from_goal_id',
      'to_goal_id',
      'relation',
      'created_at',
    ])
    expect(indexesFor('goal_links').map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_goal_links_relation',
      'idx_goal_links_project',
    ]))

    expect(columnsFor('goal_drift_events').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'goal_id',
      'drift_type',
      'severity',
      'status',
      'observed_project_status',
      'expected_project_status',
      'observed',
      'expected',
      'reason',
      'suggested_rewrite',
      'version',
      'created_at',
      'updated_at',
      'resolved_at',
    ])
    expect(indexesFor('goal_drift_events').map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_goal_drift_project_status',
      'idx_goal_drift_goal',
    ]))

    expect(columnsFor('world_state_items').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'subject_type',
      'subject_key',
      'desired_state',
      'observed_state',
      'reconciliation_state',
      'drift_reason',
      'version',
      'created_at',
      'updated_at',
      'observed_at',
      'reconciled_at',
    ])
    expect(indexesFor('world_state_items').map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_world_state_items_subject',
      'idx_world_state_items_project_state',
    ]))

    expect(columnsFor('workflow_ownerships').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'scope_type',
      'scope_key',
      'owner_id',
      'owner_kind',
      'leader_state',
      'epoch',
      'fencing_token',
      'lease_expires_at',
      'heartbeat_at',
      'last_claimed_at',
      'last_released_at',
      'release_reason',
      'contention_reason',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexesFor('workflow_ownerships').map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_workflow_ownership_scope',
      'idx_workflow_ownership_project_state',
      'idx_workflow_ownership_lease',
      'idx_workflow_ownership_owner',
    ]))

    expect(columnsFor('workflow_ownership_events').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'ownership_id',
      'scope_type',
      'scope_key',
      'event_type',
      'owner_id',
      'owner_kind',
      'epoch',
      'fencing_token',
      'lease_expires_at',
      'reason',
      'details',
      'version',
      'created_at',
    ])
    expect(indexesFor('workflow_ownership_events').map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_workflow_ownership_events_project_created',
      'idx_workflow_ownership_events_scope',
    ]))

    expect(columnsFor('global_admission_requests').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'scope_type',
      'scope_key',
      'resource_class',
      'priority',
      'requested_units',
      'status',
      'requester_id',
      'queue_order',
      'lease_expires_at',
      'admitted_at',
      'released_at',
      'decision_reason',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexesFor('global_admission_requests').map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_global_admission_resource_status',
      'idx_global_admission_project_status',
      'idx_global_admission_lease',
    ]))

    expect(columnsFor('epistemic_ledger_entries').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'subject_type',
      'subject_key',
      'statement',
      'kind',
      'status',
      'confidence',
      'calibration_state',
      'evidence',
      'rationale',
      'unknown_reason',
      'observed_outcome',
      'calibration_delta',
      'calibrated_at',
      'resolved_at',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexesFor('epistemic_ledger_entries').map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_epistemic_ledger_subject_statement',
      'idx_epistemic_ledger_project_status',
      'idx_epistemic_ledger_calibration',
    ]))

    expect(columnsFor('epistemic_calibration_events').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'entry_id',
      'outcome',
      'expected_confidence',
      'observed_confidence',
      'delta',
      'calibration_state',
      'evidence',
      'notes',
      'version',
      'created_at',
    ])
    expect(indexesFor('epistemic_calibration_events').map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_epistemic_calibration_project_created',
      'idx_epistemic_calibration_entry',
    ]))

    expect(columnsFor('service_catalog_entries').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'service_name',
      'owning_team',
      'contract_version',
      'compatibility_window',
      'slo_ms',
      'availability_target_bps',
      'contract_summary',
      'consumer_teams',
      'status',
      'created_at',
      'updated_at',
    ])
    expect(indexesFor('service_catalog_entries').map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_service_catalog_project_service',
      'idx_service_catalog_project_status',
      'idx_service_catalog_project_contract',
    ]))

    expect(columnsFor('service_catalog_bindings').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'provider_service_id',
      'consumer_project_id',
      'consumer_team',
      'required_version',
      'required_compatibility_window',
      'binding_status',
      'notes',
      'created_at',
      'updated_at',
    ])
    expect(indexesFor('service_catalog_bindings').map((index) => index.name)).toEqual(expect.arrayContaining([
      'uq_service_catalog_binding',
      'idx_service_catalog_binding_project_status',
      'idx_service_catalog_binding_provider_consumer',
    ]))

    expect(columnsFor('workload_identity_envelopes').map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'subject',
      'audience',
      'scope',
      'claims',
      'signature',
      'key_id',
      'issued_at',
      'expires_at',
      'consumed_at',
      'revoked_at',
      'version',
      'created_at',
      'updated_at',
    ])
  })

  it('creates PAAC work intake tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columns = sqlite.prepare('PRAGMA table_info(work_intake_items)').all() as { name: string }[]
    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'work_intake_items'")
      .all() as { name: string }[]

    expect(columns.map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'title',
      'description',
      'source_type',
      'priority',
      'cadence',
      'status',
      'owner_id',
      'notes',
      'linked_task_id',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_work_intake_project_status_priority',
      'idx_work_intake_project_cadence',
    ]))
  })

  it('creates PAAC staffing tables and indexes', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columns = sqlite.prepare('PRAGMA table_info(staffing_assignments)').all() as { name: string }[]
    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'staffing_assignments'")
      .all() as { name: string }[]

    expect(columns.map((column) => column.name)).toEqual([
      'id',
      'project_id',
      'role_name',
      'assignee_id',
      'backup_assignee_id',
      'capacity_percent',
      'handover_summary',
      'dependency_team',
      'dependency_contract',
      'status',
      'version',
      'created_at',
      'updated_at',
    ])
    expect(indexes.map((index) => index.name)).toEqual(expect.arrayContaining([
      'idx_staffing_assignments_project_status',
      'idx_staffing_assignments_project_role',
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
})
