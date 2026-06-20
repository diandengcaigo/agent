import type Database from 'better-sqlite3'

export interface NativeHandoffSeed {
  conversationId: string
  sourceAgentId: string
  targetAgentId: string
  parentRunId: string
  sourceDispatchTaskRowId: string
  pendingHandoffId: string
}

export function seedNativeHandoffFixture(sqlite: Database.Database): NativeHandoffSeed {
  const now = 1_700_000_000_000
  const seed: NativeHandoffSeed = {
    conversationId: 'conv_native_handoff',
    sourceAgentId: 'ag_source',
    targetAgentId: 'ag_target',
    parentRunId: 'run_parent',
    sourceDispatchTaskRowId: 'dtask_source',
    pendingHandoffId: 'phf_pending',
  }

  sqlite.prepare(`
    INSERT INTO agents (
      id, name, avatar, description, capabilities, system_prompt, adapter_name,
      tool_names, is_builtin, is_orchestrator, supports_vision, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)
  `).run(
    seed.sourceAgentId,
    'Source',
    'S',
    'Source test agent',
    '[]',
    'source',
    'mock',
    '[]',
    now,
  )
  sqlite.prepare(`
    INSERT INTO agents (
      id, name, avatar, description, capabilities, system_prompt, adapter_name,
      tool_names, is_builtin, is_orchestrator, supports_vision, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)
  `).run(
    seed.targetAgentId,
    'Target',
    'T',
    'Target test agent',
    '[]',
    'target',
    'mock',
    '[]',
    now,
  )
  sqlite.prepare(`
    INSERT INTO conversations (
      id, title, mode, agent_ids, created_at, updated_at
    ) VALUES (?, ?, 'group', ?, ?, ?)
  `).run(seed.conversationId, 'Native handoff fixture', JSON.stringify([seed.sourceAgentId, seed.targetAgentId]), now, now)
  sqlite.prepare(`
    INSERT INTO agent_runs (
      id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at
    ) VALUES (?, ?, ?, NULL, 'running', NULL, ?)
  `).run(seed.parentRunId, seed.conversationId, seed.sourceAgentId, now)
  sqlite.prepare(`
    INSERT INTO dispatch_tasks (
      id, conversation_id, parent_run_id, task_id, agent_id, plan_item,
      current_state, state_version, last_event_sequence, created_at, updated_at
    ) VALUES (?, ?, ?, 'task_source', ?, ?, 'waiting_approval', 0, 0, ?, ?)
  `).run(
    seed.sourceDispatchTaskRowId,
    seed.conversationId,
    seed.parentRunId,
    seed.sourceAgentId,
    JSON.stringify({ id: 'task_source', agentId: seed.sourceAgentId, task: 'Source task' }),
    now,
    now,
  )

  return seed
}
