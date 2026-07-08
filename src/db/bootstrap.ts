/**
 * DB 启动期自举：建表 + 自动 seed 内置 agent。
 *
 * 设计意图：
 *  - 打包后桌面版第一次启动时，userData 里只有空 DB 文件，没有任何表 / 数据。
 *    本模块在 client.ts 初始化 drizzle 之前同步建表（CREATE TABLE IF NOT EXISTS）。
 *  - 内置 agent 也在此自动 seed —— 不再需要用户手动 `pnpm db:seed`（packaged 应用里也没有 pnpm 可用）。
 *
 * 全部用 better-sqlite3 原生同步 API：
 *  - CJS 标准下 `client.ts` 模块顶层不能 await；drizzle 的 query API 全是 Promise，没法在 module-init 阶段调
 *  - better-sqlite3 是同步的 native binding，prepare/run 立即返回，对 sub-ms 启动期开销可忽略
 *
 * 幂等：
 *  - CREATE TABLE IF NOT EXISTS 不重复建表
 *  - seed 前先查 is_builtin=1 是否已有记录，已有就跳过
 *
 * 详见 Spec 12 §5 / §6 与 Spec 08。
 */
import type Database from 'better-sqlite3'

import { BUILTIN_AGENTS, UI_DESIGNER_ARTIFACT_PROMPT_HINT } from './builtin-agents'
import { BUILTIN_SKILLS } from './builtin-agent-skills'

const FRONTEND_DEPLOYMENT_PROMPT_HINT =
  'deploy_artifact / deploy_workspace 返回的 previewPath 是当前 AgentHub 实例下的相对路径，不要在文字总结里把它改写成公网域名或自造完整 URL；让用户点击部署卡片按钮，或原样引用 previewPath。'
const FRONTEND_LOCAL_WORKSPACE_PROMPT_HINT =
  '当 workspace_info mode=local 且用户要求创建 / 修改 / 初始化 / 调试前端项目、源码文件、依赖或构建配置时，优先使用 fs_read / fs_write / bash 直接操作本地文件并运行验证；不要用 write_artifact 代替应该落盘的源码。构建出 dist/build/out 等静态目录后，可用 deploy_workspace 生成部署预览卡。只有用户明确要求网页产物、可预览原型、artifact 或独立 demo 时，才用 write_artifact + deploy_artifact。'
const REVIEWER_LOCAL_WORKSPACE_PROMPT_HINT =
  '本地代码审查先用 fs_read 查看关键文件，必要时用 bash 运行检查命令；不要只根据文件名、任务摘要或 artifact 占位做判断。'
const BUILTIN_TOOL_UPGRADES = new Map(
  BUILTIN_AGENTS.map((agent) => [agent.id, agent.toolNames] as const),
)

const DDL: string[] = [
  // ─── agents ────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL,
    description TEXT NOT NULL,
    capabilities TEXT NOT NULL,
    system_prompt TEXT NOT NULL,
    adapter_name TEXT NOT NULL,
    model_provider TEXT,
    model_id TEXT,
    api_key TEXT,
    api_base_url TEXT,
    tool_names TEXT NOT NULL,
    workspace_path_allowlist TEXT NOT NULL DEFAULT '[]',
    mcp_server_ids TEXT NOT NULL DEFAULT '[]',
    skill_ids TEXT NOT NULL DEFAULT '[]',
    is_builtin INTEGER NOT NULL DEFAULT 0,
    is_orchestrator INTEGER NOT NULL DEFAULT 0,
    supports_vision INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,

  // ─── conversations ─────────────────────────────
  `CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    mode TEXT NOT NULL,
    agent_ids TEXT NOT NULL,
    pinned_message_ids TEXT NOT NULL DEFAULT '[]',
    bookmarked_message_ids TEXT NOT NULL DEFAULT '[]',
    archived INTEGER NOT NULL DEFAULT 0,
    pinned_at INTEGER,
    fs_write_approval_mode TEXT NOT NULL DEFAULT 'review',
    project_id TEXT,
    auto_retro_enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_conv_updated ON conversations(updated_at)`,

  // ─── PAAC projects ─────────────────────────────
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    goal TEXT NOT NULL,
    status TEXT NOT NULL,
    status_reason TEXT,
    primary_conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
    workspace_id TEXT,
    owner_id TEXT NOT NULL DEFAULT 'local-user',
    autonomy_level INTEGER NOT NULL DEFAULT 1,
    budget_tokens INTEGER,
    budget_cost_micros INTEGER,
    spent_tokens INTEGER NOT NULL DEFAULT 0,
    spent_cost_micros INTEGER NOT NULL DEFAULT 0,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_projects_status_updated ON projects(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_projects_owner_updated ON projects(owner_id, updated_at)`,

  // ─── PAAC project tasks ────────────────────────
  `CREATE TABLE IF NOT EXISTS project_tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'implementation',
    assignee_agent_id TEXT REFERENCES agents(id),
    role TEXT NOT NULL DEFAULT 'developer',
    acceptance_criteria TEXT NOT NULL DEFAULT '[]',
    expected_artifacts TEXT NOT NULL DEFAULT '[]',
    lease_owner TEXT,
    lease_expires_at INTEGER,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    completed_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_tasks_project_status ON project_tasks(project_id, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_project_tasks_lease ON project_tasks(status, lease_expires_at)`,
  `CREATE TABLE IF NOT EXISTS project_task_dependencies (
    task_id TEXT NOT NULL REFERENCES project_tasks(id) ON DELETE CASCADE,
    depends_on_task_id TEXT NOT NULL REFERENCES project_tasks(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_project_task_dependencies ON project_task_dependencies(task_id, depends_on_task_id)`,
  `CREATE INDEX IF NOT EXISTS idx_project_task_dependencies_depends_on ON project_task_dependencies(depends_on_task_id)`,

  // ─── PAAC project events / approvals ───────────
  `CREATE TABLE IF NOT EXISTS project_events (
    event_ordinal INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    task_id TEXT REFERENCES project_tasks(id) ON DELETE SET NULL,
    type TEXT NOT NULL,
    actor_type TEXT NOT NULL,
    actor_id TEXT,
    idempotency_key TEXT,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_events_project_ordinal ON project_events(project_id, event_ordinal)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_project_events_idempotency ON project_events(project_id, idempotency_key) WHERE idempotency_key IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS project_event_outbox (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL UNIQUE REFERENCES project_events(id) ON DELETE CASCADE,
    event_ordinal INTEGER NOT NULL,
    consumer_key TEXT NOT NULL DEFAULT 'project_replay',
    status TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    available_at INTEGER NOT NULL,
    payload TEXT NOT NULL,
    last_error TEXT,
    created_at INTEGER NOT NULL,
    dispatched_at INTEGER,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_event_outbox_project_status ON project_event_outbox(project_id, status, available_at)`,
  `CREATE INDEX IF NOT EXISTS idx_project_event_outbox_project_ordinal ON project_event_outbox(project_id, event_ordinal)`,
  `CREATE TABLE IF NOT EXISTS project_approvals (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    task_id TEXT REFERENCES project_tasks(id) ON DELETE SET NULL,
    status TEXT NOT NULL,
    risk_level TEXT NOT NULL,
    request TEXT NOT NULL,
    resolved_by TEXT,
    decision_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    resolved_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_approvals_project_status ON project_approvals(project_id, status, created_at)`,
  `CREATE TABLE IF NOT EXISTS project_checkpoints (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    summary TEXT,
    snapshot TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_checkpoints_project_created ON project_checkpoints(project_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS project_recovery_decisions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    checkpoint_id TEXT REFERENCES project_checkpoints(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    status TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    reason TEXT,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_recovery_decisions_project_created ON project_recovery_decisions(project_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_project_recovery_decisions_project_action ON project_recovery_decisions(project_id, action, created_at)`,
  `CREATE TABLE IF NOT EXISTS artifact_provenance (
    id TEXT PRIMARY KEY,
    artifact_id TEXT NOT NULL UNIQUE REFERENCES artifacts(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    source_kind TEXT NOT NULL,
    agent_id TEXT REFERENCES agents(id),
    run_id TEXT,
    task_id TEXT REFERENCES project_tasks(id) ON DELETE SET NULL,
    tool_invocation_id TEXT REFERENCES tool_invocations(id) ON DELETE SET NULL,
    receipt TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_artifact_provenance_project_created ON artifact_provenance(project_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_artifact_provenance_artifact ON artifact_provenance(artifact_id)`,
  `CREATE TABLE IF NOT EXISTS project_release_manifests (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    summary TEXT,
    snapshot TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_release_manifests_project_created ON project_release_manifests(project_id, created_at)`,

  // ─── messages ──────────────────────────────────
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    agent_id TEXT REFERENCES agents(id),
    parts TEXT NOT NULL,
    status TEXT NOT NULL,
    parent_message_id TEXT,
    mentioned_agent_ids TEXT NOT NULL DEFAULT '[]',
    run_id TEXT,
    usage TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON messages(conversation_id, created_at)`,

  // ─── artifacts ─────────────────────────────────
  `CREATE TABLE IF NOT EXISTS artifacts (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    parent_artifact_id TEXT,
    created_by_agent_id TEXT NOT NULL REFERENCES agents(id),
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_artifacts_conv ON artifacts(conversation_id)`,

  // ─── workspaces ────────────────────────────────
  `CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL UNIQUE REFERENCES conversations(id) ON DELETE CASCADE,
    root_path TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'sandbox',
    bound_path TEXT,
    created_at INTEGER NOT NULL
  )`,

  // ─── attachments ───────────────────────────────
  `CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    size INTEGER NOT NULL,
    mime_type TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_attachments_conv ON attachments(conversation_id)`,

  // ─── agent_runs ────────────────────────────────
  `CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    agent_id TEXT NOT NULL REFERENCES agents(id),
    trigger_message_id TEXT,
    status TEXT NOT NULL,
    error TEXT,
    parent_run_id TEXT,
    usage TEXT,
    started_at INTEGER NOT NULL,
    finished_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_runs_parent ON agent_runs(parent_run_id)`,

  // ─── tool_invocations ─────────────────────────
  `CREATE TABLE IF NOT EXISTS tool_invocations (
    id TEXT PRIMARY KEY,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    run_id TEXT NOT NULL,
    agent_id TEXT NOT NULL REFERENCES agents(id),
    tool_name TEXT NOT NULL,
    status TEXT NOT NULL,
    risk_level TEXT NOT NULL,
    approval_id TEXT REFERENCES project_approvals(id) ON DELETE SET NULL,
    input TEXT NOT NULL,
    input_hash TEXT NOT NULL,
    receipt TEXT,
    output TEXT,
    output_hash TEXT,
    error_json TEXT,
    created_at INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tool_invocations_project_started ON tool_invocations(project_id, started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_tool_invocations_conv_started ON tool_invocations(conversation_id, started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_tool_invocations_run_started ON tool_invocations(run_id, started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_tool_invocations_tool_started ON tool_invocations(tool_name, started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_tool_invocations_status_started ON tool_invocations(status, started_at)`,

  // ─── dispatch_tasks ───────────────────────────
  `CREATE TABLE IF NOT EXISTS dispatch_tasks (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    parent_run_id TEXT NOT NULL,
    child_run_id TEXT,
    task_id TEXT NOT NULL,
    agent_id TEXT REFERENCES agents(id),
    plan_item TEXT NOT NULL,
    current_state TEXT NOT NULL,
    state_version INTEGER NOT NULL DEFAULT 0,
    last_event_sequence INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_dispatch_tasks_conv ON dispatch_tasks(conversation_id)`,
  `CREATE INDEX IF NOT EXISTS idx_dispatch_tasks_parent ON dispatch_tasks(parent_run_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_dispatch_tasks_parent_task ON dispatch_tasks(parent_run_id, task_id)`,

  // ─── task_events ──────────────────────────────
  `CREATE TABLE IF NOT EXISTS task_events (
    event_ordinal INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    dispatch_task_row_id TEXT NOT NULL REFERENCES dispatch_tasks(id) ON DELETE CASCADE,
    run_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    agent_id TEXT REFERENCES agents(id),
    sequence INTEGER NOT NULL,
    schema_version INTEGER NOT NULL,
    type TEXT NOT NULL,
    actor_type TEXT NOT NULL,
    actor_id TEXT,
    correlation_id TEXT NOT NULL,
    causation_id TEXT,
    idempotency_key TEXT,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_task_events_task_sequence ON task_events(dispatch_task_row_id, sequence)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_task_events_task_idempotency ON task_events(dispatch_task_row_id, idempotency_key) WHERE idempotency_key IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_task_events_conv_created ON task_events(conversation_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_task_events_conv_ordinal ON task_events(conversation_id, event_ordinal)`,

  // ─── pending_handoffs ─────────────────────────
  `CREATE TABLE IF NOT EXISTS pending_handoffs (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    parent_run_id TEXT NOT NULL,
    source_task_id TEXT NOT NULL,
    from_agent_id TEXT NOT NULL REFERENCES agents(id),
    suggested_to_agent_id TEXT REFERENCES agents(id),
    resolved_to_agent_id TEXT REFERENCES agents(id),
    original_request TEXT NOT NULL,
    editable_draft TEXT NOT NULL,
    agent_suggested_risk TEXT,
    system_risk_level TEXT NOT NULL,
    system_risk_reasons TEXT NOT NULL,
    lineage TEXT NOT NULL,
    handoff_depth INTEGER NOT NULL,
    request_key TEXT NOT NULL,
    dispatch_key TEXT,
    requested_event_id TEXT NOT NULL,
    pending_approval_event_id TEXT,
    status TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 0,
    resolved_by TEXT,
    dispatched_task_id TEXT,
    dispatch_attempted_at INTEGER,
    created_at INTEGER NOT NULL,
    resolved_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pending_handoffs_conv_status ON pending_handoffs(conversation_id, status)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_handoffs_request_key ON pending_handoffs(request_key)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_handoffs_dispatch_key ON pending_handoffs(dispatch_key) WHERE dispatch_key IS NOT NULL`,

  // ─── conversation_context_summaries ─────────────────────────
  `CREATE TABLE IF NOT EXISTS conversation_context_summaries (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    covered_until_message_id TEXT NOT NULL,
    covered_until_created_at INTEGER NOT NULL,
    source_message_count INTEGER NOT NULL,
    token_estimate INTEGER NOT NULL,
    model_provider TEXT,
    model_id TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_context_summaries_conv_created ON conversation_context_summaries(conversation_id, created_at)`,

  // ─── app_settings ──────────────────────────────
  `CREATE TABLE IF NOT EXISTS app_settings (
    id TEXT PRIMARY KEY,
    anthropic_api_key TEXT,
    anthropic_base_url TEXT,
    openai_api_key TEXT,
    deepseek_api_key TEXT,
    ark_api_key TEXT,
    companion_mode TEXT NOT NULL DEFAULT 'off',
    mobile_device_token TEXT,
    deployment_publish_enabled INTEGER NOT NULL DEFAULT 0,
    deployment_publish_dir TEXT,
    deployment_public_base_url TEXT,
    updated_at INTEGER NOT NULL
  )`,

  // ─── mcp_servers ───────────────────────────────
  `CREATE TABLE IF NOT EXISTS mcp_servers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    transport TEXT NOT NULL,
    command TEXT,
    args TEXT,
    env TEXT,
    url TEXT,
    headers TEXT,
    auth_type TEXT NOT NULL DEFAULT 'none',
    oauth_client_id TEXT,
    oauth_client_secret TEXT,
    oauth_scope TEXT,
    oauth_redirect_uri TEXT,
    oauth_state TEXT,
    oauth_code_verifier TEXT,
    oauth_tokens TEXT,
    oauth_discovery_state TEXT,
    trust TEXT NOT NULL DEFAULT 'ask',
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,

  // ─── agent_skills ─────────────────────────────
  `CREATE TABLE IF NOT EXISTS agent_skills (
    id TEXT PRIMARY KEY,
    agent_id TEXT REFERENCES agents(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    content TEXT NOT NULL,
    trigger_keywords TEXT NOT NULL DEFAULT '[]',
    tags TEXT NOT NULL DEFAULT '[]',
    use_count INTEGER NOT NULL DEFAULT 0,
    success_rate REAL NOT NULL DEFAULT 0,
    last_used_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_agent_skills_agent ON agent_skills(agent_id)`,
  `CREATE INDEX IF NOT EXISTS idx_agent_skills_name ON agent_skills(name)`,

  // ─── project_memories ─────────────────────────
  `CREATE TABLE IF NOT EXISTS project_memories (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('fact','decision','lesson','convention')),
    content TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('agent','user','retro')),
    source_session_id TEXT,
    relevance_score INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_project_memories_project ON project_memories(project_id, type)`,

  // ─── session_retros ───────────────────────────
  `CREATE TABLE IF NOT EXISTS session_retros (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    key_decisions TEXT NOT NULL DEFAULT '[]',
    artifact_ids TEXT NOT NULL DEFAULT '[]',
    pitfalls TEXT NOT NULL DEFAULT '[]',
    lessons_learned TEXT NOT NULL DEFAULT '[]',
    agent_performance TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    model_used TEXT,
    token_usage INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_session_retros_project ON session_retros(project_id, created_at)`,

  // ─── cron / webhook automation ────────────────
  `CREATE TABLE IF NOT EXISTS cron_jobs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    schedule TEXT NOT NULL,
    prompt TEXT NOT NULL,
    skill_ids TEXT NOT NULL DEFAULT '[]',
    agent_id TEXT NOT NULL REFERENCES agents(id),
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    enabled INTEGER NOT NULL DEFAULT 1,
    last_run_at INTEGER,
    last_run_status TEXT,
    next_run_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS webhook_subscriptions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    path TEXT NOT NULL UNIQUE,
    secret TEXT NOT NULL,
    prompt TEXT NOT NULL,
    skill_ids TEXT NOT NULL DEFAULT '[]',
    agent_id TEXT NOT NULL REFERENCES agents(id),
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS webhook_events (
    id TEXT PRIMARY KEY,
    subscription_id TEXT NOT NULL REFERENCES webhook_subscriptions(id),
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    run_id TEXT,
    created_at INTEGER NOT NULL
  )`,

  // ─── audit_events ─────────────────────────────
  `CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    actor_id TEXT,
    metadata TEXT,
    event_ordinal INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_events_project_ordinal ON audit_events(project_id, event_ordinal)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_events_entity ON audit_events(entity_type, entity_id, event_ordinal)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_events_action ON audit_events(action, created_at)`,

  // ─── review_cycles ────────────────────────────
  `CREATE TABLE IF NOT EXISTS review_cycles (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    reviewer_agent_id TEXT REFERENCES agents(id),
    reviewee_agent_id TEXT NOT NULL REFERENCES agents(id),
    trigger TEXT NOT NULL CHECK(trigger IN ('auto','manual')),
    status TEXT NOT NULL CHECK(status IN ('pending','in_progress','completed','rejected')),
    review_prompt TEXT,
    feedback TEXT,
    strengths TEXT,
    improvements TEXT,
    created_at INTEGER NOT NULL,
    completed_at INTEGER
  )`,

  // ─── GitHub connections ───────────────────────
  `CREATE TABLE IF NOT EXISTS github_connections (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    owner TEXT NOT NULL,
    repo TEXT NOT NULL,
    default_branch TEXT NOT NULL DEFAULT 'main',
    token_secret_ref TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS github_prs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    run_id TEXT,
    branch TEXT NOT NULL,
    commit_sha TEXT,
    pr_url TEXT,
    pr_number INTEGER,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at INTEGER NOT NULL
  )`,

  // ─── profiles / notifications ─────────────────
  `CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    config TEXT NOT NULL DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notification_channels (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    config TEXT NOT NULL DEFAULT '{}',
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,

  // ─── V2.3 MCP / Notifications / Webhook / Cron tables ─
  `CREATE TABLE IF NOT EXISTS mcp_server_configs (
    id TEXT PRIMARY KEY,
    mcp_server_id TEXT NOT NULL REFERENCES mcp_servers(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notification_events (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    event_type TEXT NOT NULL,
    channel TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    delivered_at INTEGER,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id TEXT PRIMARY KEY,
    subscription_id TEXT NOT NULL REFERENCES webhook_subscriptions(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL,
    payload_hash TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS cron_runs (
    id TEXT PRIMARY KEY,
    cron_job_id TEXT NOT NULL REFERENCES cron_jobs(id) ON DELETE CASCADE,
    run_id TEXT,
    trigger_time INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'running',
    error TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS export_jobs (
    id TEXT PRIMARY KEY,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    export_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    file_path TEXT,
    file_size INTEGER,
    redaction_level TEXT NOT NULL DEFAULT 'full',
    error TEXT,
    created_at INTEGER NOT NULL,
    completed_at INTEGER
  )`,

  // ─── V2.7 feedback_events ────────────────────
  `CREATE TABLE IF NOT EXISTS feedback_events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    description TEXT NOT NULL,
    log_summary TEXT,
    screenshot TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    source TEXT NOT NULL DEFAULT 'web',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_events_type ON feedback_events(type)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_events_created ON feedback_events(created_at)`,
]

/** 建表 / 建索引（幂等）。 */
function ensureSchema(sqlite: Database.Database): void {
  for (const stmt of DDL) {
    sqlite.exec(stmt)
  }
  safeAlter(sqlite, `ALTER TABLE app_settings ADD COLUMN companion_mode TEXT NOT NULL DEFAULT 'off'`)
  safeAlter(sqlite, `ALTER TABLE app_settings ADD COLUMN mobile_device_token TEXT`)
  safeAlter(sqlite, `ALTER TABLE app_settings ADD COLUMN deployment_publish_enabled INTEGER NOT NULL DEFAULT 0`)
  safeAlter(sqlite, `ALTER TABLE app_settings ADD COLUMN deployment_publish_dir TEXT`)
  safeAlter(sqlite, `ALTER TABLE app_settings ADD COLUMN deployment_public_base_url TEXT`)
  safeAlter(sqlite, `ALTER TABLE agents ADD COLUMN workspace_path_allowlist TEXT NOT NULL DEFAULT '[]'`)
  safeAlter(sqlite, `ALTER TABLE agents ADD COLUMN mcp_server_ids TEXT NOT NULL DEFAULT '[]'`)
  safeAlter(sqlite, `ALTER TABLE agents ADD COLUMN skill_ids TEXT NOT NULL DEFAULT '[]'`)
  safeAlter(sqlite, `ALTER TABLE conversations ADD COLUMN project_id TEXT`)
  safeAlter(sqlite, `ALTER TABLE conversations ADD COLUMN auto_retro_enabled INTEGER NOT NULL DEFAULT 1`)
  safeAlter(sqlite, `ALTER TABLE project_event_outbox ADD COLUMN consumer_key TEXT NOT NULL DEFAULT 'project_replay'`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN auth_type TEXT NOT NULL DEFAULT 'none'`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_client_id TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_client_secret TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_scope TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_redirect_uri TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_state TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_code_verifier TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_tokens TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_discovery_state TEXT`)
}

function safeAlter(sqlite: Database.Database, stmt: string): void {
  try {
    sqlite.exec(stmt)
  } catch (err) {
    if (err instanceof Error && err.message.includes('duplicate column name')) return
    throw err
  }
}

/** 已有任意 builtin agent 就跳过；否则一次插入全部。 */
function ensureBuiltinAgents(sqlite: Database.Database): void {
  const existingIds = new Set(
    (sqlite
      .prepare('SELECT id FROM agents WHERE is_builtin = 1')
      .all() as { id: string }[]).map((r) => r.id),
  )

  const missingAgents = BUILTIN_AGENTS.filter((a) => !existingIds.has(a.id))
  if (missingAgents.length === 0) return

  const insert = sqlite.prepare(`
    INSERT INTO agents (
      id, name, avatar, description, capabilities, system_prompt,
      adapter_name, model_provider, model_id, api_key, api_base_url,
      tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, created_at
    ) VALUES (
      @id, @name, @avatar, @description, @capabilities, @system_prompt,
      @adapter_name, @model_provider, @model_id, @api_key, @api_base_url,
      @tool_names, @workspace_path_allowlist, @is_builtin, @is_orchestrator, @supports_vision, @created_at
    )
  `)

  const tx = sqlite.transaction((agents: typeof BUILTIN_AGENTS) => {
    for (const a of agents) {
      insert.run({
        id: a.id,
        name: a.name,
        avatar: a.avatar,
        description: a.description,
        capabilities: JSON.stringify(a.capabilities),
        system_prompt: a.systemPrompt,
        adapter_name: a.adapterName,
        model_provider: a.modelProvider ?? null,
        model_id: a.modelId ?? null,
        api_key: a.apiKey ?? null,
        api_base_url: a.apiBaseUrl ?? null,
        tool_names: JSON.stringify(a.toolNames),
        workspace_path_allowlist: JSON.stringify(a.workspacePathAllowlist ?? []),
        is_builtin: a.isBuiltin ? 1 : 0,
        is_orchestrator: a.isOrchestrator ? 1 : 0,
        supports_vision: a.supportsVision ? 1 : 0,
        created_at: a.createdAt,
      })
    }
  })

  tx(missingAgents)
}

function upgradeBuiltinAgents(sqlite: Database.Database): void {
  const rows = sqlite
    .prepare('SELECT id, tool_names, system_prompt FROM agents WHERE is_builtin = 1')
    .all() as { id: string; tool_names: string; system_prompt: string }[]

  const update = sqlite.prepare(
    'UPDATE agents SET tool_names = ?, system_prompt = ? WHERE id = ? AND is_builtin = 1',
  )

  for (const row of rows) {
    let changed = false
    let toolNames: string[]
    try {
      const parsed = JSON.parse(row.tool_names) as unknown
      toolNames = Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : []
    } catch {
      toolNames = []
    }

    for (const toolName of BUILTIN_TOOL_UPGRADES.get(row.id) ?? []) {
      if (toolNames.includes(toolName)) continue
      if (toolName === 'deploy_artifact') {
        const insertAfter = toolNames.indexOf('write_artifact')
        if (insertAfter >= 0) toolNames.splice(insertAfter + 1, 0, toolName)
        else toolNames.push(toolName)
      } else {
        toolNames.push(toolName)
      }
      changed = true
    }

    let systemPrompt = row.system_prompt
    if (row.id === 'ag_frontend' && !systemPrompt.includes('deploy_artifact')) {
      systemPrompt +=
        '\n\n完成 web_app 产物后必须调用 deploy_artifact，让用户在消息里拿到部署状态卡和可打开的本地预览路径。'
      changed = true
    }
    if (
      row.id === 'ag_frontend' &&
      !systemPrompt.includes('不要在文字总结里把它改写成公网域名')
    ) {
      systemPrompt += `\n\n${FRONTEND_DEPLOYMENT_PROMPT_HINT}`
      changed = true
    }
    if (
      row.id === 'ag_frontend' &&
      (!systemPrompt.includes('不要用 write_artifact 代替应该落盘的源码') ||
        !systemPrompt.includes('deploy_workspace'))
    ) {
      systemPrompt += `\n\n${FRONTEND_LOCAL_WORKSPACE_PROMPT_HINT}`
      changed = true
    }
    if (row.id === 'ag_reviewer' && !systemPrompt.includes('本地代码审查先用 fs_read')) {
      systemPrompt += `\n\n${REVIEWER_LOCAL_WORKSPACE_PROMPT_HINT}`
      changed = true
    }
    if (row.id === 'ag_designer' && !systemPrompt.includes('禁止 write_artifact({})')) {
      systemPrompt += `\n\n${UI_DESIGNER_ARTIFACT_PROMPT_HINT}`
      changed = true
    }

    if (changed) update.run(JSON.stringify(toolNames), systemPrompt, row.id)
  }
}

function ensureBuiltinSkills(sqlite: Database.Database): void {
  const insertSkill = sqlite.prepare(`
    INSERT OR IGNORE INTO agent_skills (
      id, agent_id, name, description, content, trigger_keywords, tags,
      use_count, success_rate, last_used_at, created_at, updated_at
    ) VALUES (
      @id, @agent_id, @name, @description, @content, @trigger_keywords, @tags,
      0, 0, NULL, @created_at, @updated_at
    )
  `)
  const updateAgentSkills = sqlite.prepare(
    'UPDATE agents SET skill_ids = ? WHERE id = ? AND is_builtin = 1',
  )

  const byAgentId = new Map<string, string[]>()
  const tx = sqlite.transaction(() => {
    for (const skill of BUILTIN_SKILLS) {
      if (!skill.agentId) continue
      insertSkill.run({
        id: skill.id,
        agent_id: skill.agentId,
        name: skill.name,
        description: skill.description,
        content: skill.content,
        trigger_keywords: JSON.stringify(skill.triggerKeywords ?? []),
        tags: JSON.stringify(skill.tags ?? []),
        created_at: skill.createdAt,
        updated_at: skill.updatedAt,
      })
      byAgentId.set(skill.agentId, [...(byAgentId.get(skill.agentId) ?? []), skill.id])
    }

    for (const [agentId, skillIds] of byAgentId) {
      updateAgentSkills.run(JSON.stringify(skillIds), agentId)
    }
  })

  tx()
}

export function bootstrapDatabase(sqlite: Database.Database): void {
  ensureSchema(sqlite)
  ensureBuiltinAgents(sqlite)
  upgradeBuiltinAgents(sqlite)
  ensureBuiltinSkills(sqlite)
}
