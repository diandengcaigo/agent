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
  `CREATE TABLE IF NOT EXISTS review_results (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    run_id TEXT,
    workspace_id TEXT,
    branch_name TEXT,
    commit_sha TEXT,
    changed_files_json TEXT NOT NULL DEFAULT '[]',
    diff_summary TEXT,
    test_result_artifact_id TEXT,
    risk_notes TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL,
    decided_at INTEGER,
    decided_by TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_review_results_project_created ON review_results(project_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_review_results_task_status ON review_results(task_id, status)`,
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

  // ─── worker registry ───────────────────────────
  `CREATE TABLE IF NOT EXISTS worker_nodes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'local',
    status TEXT NOT NULL DEFAULT 'offline',
    endpoint TEXT,
    cpu_percent INTEGER,
    memory_used_mb INTEGER,
    memory_total_mb INTEGER,
    capabilities TEXT NOT NULL DEFAULT '[]',
    current_task_id TEXT,
    last_heartbeat_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS worker_leases (
    id TEXT PRIMARY KEY,
    worker_id TEXT NOT NULL REFERENCES worker_nodes(id),
    task_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    acquired_at INTEGER NOT NULL,
    expires_at INTEGER,
    released_at INTEGER,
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

  // ─── global agent draft reviews ──────────────────────────────
  `CREATE TABLE IF NOT EXISTS agent_draft_reviews (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    status TEXT NOT NULL,
    risk_level TEXT NOT NULL,
    requested_by TEXT NOT NULL,
    reason TEXT,
    resolved_by TEXT,
    decision_reason TEXT,
    executed_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
    draft TEXT NOT NULL,
    fit_score INTEGER NOT NULL,
    fit_band TEXT NOT NULL,
    fit_reasons TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    resolved_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_agent_draft_reviews_status_created ON agent_draft_reviews(status, created_at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_draft_reviews_idempotency ON agent_draft_reviews(idempotency_key)`,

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

  // ─── skill_versions ─────────────────────────────
  `CREATE TABLE IF NOT EXISTS skill_versions (
    id TEXT PRIMARY KEY,
    skill_id TEXT NOT NULL REFERENCES agent_skills(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    prompt_content TEXT NOT NULL,
    diff TEXT,
    status TEXT NOT NULL CHECK(status IN ('active','superseded','rolled_back')),
    created_at INTEGER NOT NULL,
    created_by TEXT,
    approval_id TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_skill_versions_skill ON skill_versions(skill_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_skill_versions_skill_version ON skill_versions(skill_id, version)`,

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
  `CREATE TABLE IF NOT EXISTS protocol_hub_connections (
    id TEXT PRIMARY KEY,
    protocol_type TEXT NOT NULL,
    peer_name TEXT NOT NULL,
    endpoint_url TEXT NOT NULL,
    requested_version TEXT NOT NULL,
    negotiated_version TEXT,
    status TEXT NOT NULL DEFAULT 'planned',
    compatibility_note TEXT,
    last_checked_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_protocol_hub_connections_status_updated ON protocol_hub_connections(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_protocol_hub_connections_protocol_type ON protocol_hub_connections(protocol_type)`,
  `CREATE TABLE IF NOT EXISTS trust_domains (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    issuer TEXT NOT NULL,
    audience TEXT NOT NULL,
    identity_subject TEXT NOT NULL,
    trust_policy TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    rotated_at INTEGER,
    revoked_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_trust_domains_status_updated ON trust_domains(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_trust_domains_issuer_audience ON trust_domains(issuer, audience)`,
  `CREATE TABLE IF NOT EXISTS trust_contracts (
    id TEXT PRIMARY KEY,
    trust_domain_id TEXT NOT NULL REFERENCES trust_domains(id) ON DELETE CASCADE,
    policy_name TEXT NOT NULL,
    scope TEXT NOT NULL,
    policy_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    expires_at INTEGER,
    manual_override_by TEXT,
    manual_override_reason TEXT,
    conflict_note TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_trust_contracts_status_updated ON trust_contracts(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_trust_contracts_domain_scope ON trust_contracts(trust_domain_id, scope)`,
  `CREATE TABLE IF NOT EXISTS federated_mesh_routes (
    id TEXT PRIMARY KEY,
    source_domain_id TEXT NOT NULL REFERENCES trust_domains(id) ON DELETE CASCADE,
    target_domain_id TEXT NOT NULL REFERENCES trust_domains(id) ON DELETE CASCADE,
    protocol_hub_connection_id TEXT REFERENCES protocol_hub_connections(id) ON DELETE SET NULL,
    delegation_chain TEXT NOT NULL DEFAULT '[]',
    routing_mode TEXT NOT NULL DEFAULT 'primary',
    failover_strategy TEXT NOT NULL DEFAULT 'retry',
    status TEXT NOT NULL DEFAULT 'planned',
    last_decision TEXT,
    last_error TEXT,
    replay_cursor TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_federated_mesh_routes_status_updated ON federated_mesh_routes(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_federated_mesh_routes_source_target ON federated_mesh_routes(source_domain_id, target_domain_id)`,
  `CREATE TABLE IF NOT EXISTS federation_partners (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    name TEXT NOT NULL,
    partner_type TEXT NOT NULL DEFAULT 'external',
    status TEXT NOT NULL DEFAULT 'draft',
    trust_level TEXT NOT NULL DEFAULT 'T0',
    source_trust_domain_id TEXT REFERENCES trust_domains(id) ON DELETE SET NULL,
    mesh_route_id TEXT REFERENCES federated_mesh_routes(id) ON DELETE SET NULL,
    contact_ref TEXT,
    created_by TEXT NOT NULL,
    trust_policy_version TEXT,
    evidence_snapshot_hash TEXT,
    control_results TEXT NOT NULL DEFAULT '{}',
    trust_decision TEXT,
    trust_decision_reason TEXT,
    reviewed_at INTEGER,
    activated_at INTEGER,
    suspended_at INTEGER,
    revoked_at INTEGER,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_federation_partners_org_status_updated ON federation_partners(organization_id, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_federation_partners_trust_level_updated ON federation_partners(trust_level, updated_at)`,
  `CREATE TABLE IF NOT EXISTS federation_partner_evidence (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    partner_id TEXT NOT NULL REFERENCES federation_partners(id) ON DELETE CASCADE,
    evidence_type TEXT NOT NULL,
    source_ref TEXT NOT NULL,
    checksum TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'pending',
    expires_at INTEGER,
    reviewed_by TEXT,
    reviewed_at INTEGER,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_federation_partner_evidence_partner_type_updated ON federation_partner_evidence(partner_id, evidence_type, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_federation_partner_evidence_org_updated ON federation_partner_evidence(organization_id, updated_at)`,
  `CREATE TABLE IF NOT EXISTS federation_boundaries (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    partner_id TEXT NOT NULL REFERENCES federation_partners(id) ON DELETE CASCADE,
    allowed_organizations TEXT NOT NULL DEFAULT '[]',
    allowed_projects TEXT NOT NULL DEFAULT '[]',
    allowed_capabilities TEXT NOT NULL DEFAULT '[]',
    allowed_tools TEXT NOT NULL DEFAULT '[]',
    data_classification TEXT NOT NULL DEFAULT 'internal',
    rate_limit_profile TEXT NOT NULL DEFAULT 'standard',
    approval_profile TEXT NOT NULL DEFAULT 'human-confirmation',
    expires_at INTEGER,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_federation_boundaries_partner_version ON federation_boundaries(partner_id, version)`,
  `CREATE INDEX IF NOT EXISTS idx_federation_boundaries_org_updated ON federation_boundaries(organization_id, updated_at)`,
  `CREATE TABLE IF NOT EXISTS federation_credentials (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    partner_id TEXT NOT NULL REFERENCES federation_partners(id) ON DELETE CASCADE,
    credential_type TEXT NOT NULL DEFAULT 'restricted',
    status TEXT NOT NULL DEFAULT 'issued',
    scope_hash TEXT NOT NULL,
    issued_at INTEGER NOT NULL,
    expires_at INTEGER,
    revoked_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_federation_credentials_partner_status_updated ON federation_credentials(partner_id, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_federation_credentials_org_updated ON federation_credentials(organization_id, updated_at)`,
  `CREATE TABLE IF NOT EXISTS settlement_records (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    mesh_route_id TEXT REFERENCES federated_mesh_routes(id) ON DELETE SET NULL,
    partner_name TEXT NOT NULL,
    usage_window_start_at INTEGER NOT NULL,
    usage_window_end_at INTEGER NOT NULL,
    usage_units REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    amount_micros INTEGER NOT NULL DEFAULT 0,
    invoice_number TEXT,
    evidence_ref TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    disputed_at INTEGER,
    settled_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS billing_budgets (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    limit_micros INTEGER NOT NULL,
    used_micros INTEGER NOT NULL DEFAULT 0,
    period TEXT NOT NULL,
    alert_threshold INTEGER NOT NULL DEFAULT 80,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_billing_budgets_project_updated ON billing_budgets(project_id, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_billing_budgets_enabled_updated ON billing_budgets(enabled, updated_at)`,
  `CREATE TABLE IF NOT EXISTS billing_cost_records (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    tokens_input INTEGER NOT NULL,
    tokens_output INTEGER NOT NULL,
    cost_micros INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    timestamp INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_billing_cost_records_project_timestamp ON billing_cost_records(project_id, timestamp)`,
  `CREATE INDEX IF NOT EXISTS idx_billing_cost_records_timestamp ON billing_cost_records(timestamp)`,
  `CREATE TABLE IF NOT EXISTS trusted_marketplace_entries (
    id TEXT PRIMARY KEY,
    package_name TEXT NOT NULL,
    publisher TEXT NOT NULL,
    version TEXT NOT NULL,
    artifact_digest TEXT NOT NULL,
    signature_status TEXT NOT NULL DEFAULT 'unsigned',
    sbom_status TEXT NOT NULL DEFAULT 'pending',
    certification_status TEXT NOT NULL DEFAULT 'review',
    revocation_status TEXT NOT NULL DEFAULT 'active',
    provenance_ref TEXT NOT NULL,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_trusted_marketplace_signature_updated ON trusted_marketplace_entries(signature_status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_trusted_marketplace_certification_updated ON trusted_marketplace_entries(certification_status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_trusted_marketplace_revocation_updated ON trusted_marketplace_entries(revocation_status, updated_at)`,
  `CREATE TABLE IF NOT EXISTS industry_pack_installations (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    pack_id TEXT NOT NULL,
    pack_slug TEXT NOT NULL,
    pack_name TEXT NOT NULL,
    pack_version TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'validated',
    installed_by TEXT NOT NULL,
    installed_at INTEGER NOT NULL,
    activated_at INTEGER,
    deactivated_at INTEGER,
    uninstalled_at INTEGER,
    manifest_hash TEXT NOT NULL,
    checksum TEXT NOT NULL,
    component_refs TEXT NOT NULL DEFAULT '[]',
    source_refs TEXT NOT NULL DEFAULT '[]',
    evidence_ref TEXT NOT NULL,
    installation_plan TEXT NOT NULL,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_industry_pack_installations_org_updated ON industry_pack_installations(organization_id, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_industry_pack_installations_pack_version ON industry_pack_installations(pack_slug, pack_version)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_industry_pack_installations_org_pack ON industry_pack_installations(organization_id, pack_slug, pack_version)`,
  `CREATE TABLE IF NOT EXISTS sovereign_data_policies (
    id TEXT PRIMARY KEY,
    data_domain TEXT NOT NULL,
    residency_region TEXT NOT NULL,
    retention_days INTEGER NOT NULL,
    deletion_mode TEXT NOT NULL DEFAULT 'manual',
    lineage_scope TEXT NOT NULL,
    export_allowed INTEGER NOT NULL DEFAULT 0,
    encryption_profile TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sovereign_data_status_updated ON sovereign_data_policies(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_sovereign_data_residency_region ON sovereign_data_policies(residency_region, data_domain)`,
  `CREATE TABLE IF NOT EXISTS multi_cluster_sites (
    id TEXT PRIMARY KEY,
    cluster_name TEXT NOT NULL,
    region TEXT NOT NULL,
    provider TEXT NOT NULL,
    namespace_prefix TEXT NOT NULL,
    placement_mode TEXT NOT NULL,
    workload_count INTEGER NOT NULL DEFAULT 0,
    desired_replicas INTEGER NOT NULL DEFAULT 0,
    current_replicas INTEGER NOT NULL DEFAULT 0,
    drift_status TEXT NOT NULL DEFAULT 'synced',
    rollback_revision TEXT,
    status TEXT NOT NULL DEFAULT 'standby',
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_multi_cluster_status_updated ON multi_cluster_sites(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_multi_cluster_region ON multi_cluster_sites(region, cluster_name)`,
  `CREATE TABLE IF NOT EXISTS protocol_lab_experiments (
    id TEXT PRIMARY KEY,
    experiment_name TEXT NOT NULL,
    protocol_family TEXT NOT NULL,
    vector_name TEXT NOT NULL,
    sandbox_scope TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'planned',
    conformance_score INTEGER NOT NULL DEFAULT 0,
    last_run_at INTEGER,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_protocol_lab_status_updated ON protocol_lab_experiments(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_protocol_lab_family_vector ON protocol_lab_experiments(protocol_family, vector_name)`,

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
  safeAlter(sqlite, `ALTER TABLE agent_draft_reviews ADD COLUMN resolved_by TEXT`)
  safeAlter(sqlite, `ALTER TABLE agent_draft_reviews ADD COLUMN decision_reason TEXT`)
  safeAlter(sqlite, `ALTER TABLE agent_draft_reviews ADD COLUMN executed_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN auth_type TEXT NOT NULL DEFAULT 'none'`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_client_id TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_client_secret TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_scope TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_redirect_uri TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_state TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_code_verifier TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_tokens TEXT`)
  safeAlter(sqlite, `ALTER TABLE mcp_servers ADD COLUMN oauth_discovery_state TEXT`)
  safeAlter(sqlite, `ALTER TABLE settlement_records ADD COLUMN organization_id TEXT`)
  safeAlter(sqlite, `ALTER TABLE settlement_records ADD COLUMN project_id TEXT`)

  sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_settlement_records_org_project_updated ON settlement_records(organization_id, project_id, updated_at)`)
  sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_settlement_records_status_updated ON settlement_records(status, updated_at)`)
  sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_settlement_records_partner_window ON settlement_records(partner_name, usage_window_start_at)`)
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

function ensureProtocolHubSeeds(sqlite: Database.Database): void {
  const connectionCount = sqlite.prepare('SELECT COUNT(*) AS count FROM protocol_hub_connections').get() as {
    count: number
  }
  if (connectionCount.count > 0) return

  const now = Date.now()
  const insert = sqlite.prepare(`
    INSERT INTO protocol_hub_connections (
      id, protocol_type, peer_name, endpoint_url, requested_version,
      negotiated_version, status, compatibility_note, last_checked_at,
      created_at, updated_at
    ) VALUES (
      @id, @protocolType, @peerName, @endpointUrl, @requestedVersion,
      @negotiatedVersion, @status, @compatibilityNote, @lastCheckedAt,
      @createdAt, @updatedAt
    )
  `)

  insert.run({
    id: 'phc-browser-a2a',
    protocolType: 'a2a',
    peerName: 'Browser Validation Partner Mesh',
    endpointUrl: 'https://partner.example.com/.well-known/a2a',
    requestedVersion: '1.0.0',
    negotiatedVersion: '1.0.0',
    status: 'ready',
    compatibilityNote: 'Version negotiation completed successfully for browser validation.',
    lastCheckedAt: now + 1,
    createdAt: now + 1,
    updatedAt: now + 1,
  })

  insert.run({
    id: 'phc-browser-mcp',
    protocolType: 'mcp',
    peerName: 'Partner MCP Gateway',
    endpointUrl: 'https://partner.example.com/mcp',
    requestedVersion: '2024-11-05',
    negotiatedVersion: null,
    status: 'negotiating',
    compatibilityNote: 'Waiting on tool schema alignment before enabling the gateway.',
    lastCheckedAt: now + 2,
    createdAt: now + 2,
    updatedAt: now + 2,
  })
}

function ensureV7TrustRuntimeSeeds(sqlite: Database.Database): void {
  const now = Date.now()
  const sourceDomainId = 'tdm-browser-source'
  const targetDomainId = 'tdm-browser-target'
  const contractNow = now + 7

  const sourceExists = sqlite
    .prepare('SELECT 1 FROM trust_domains WHERE id = ? LIMIT 1')
    .get(sourceDomainId) as { '1': number } | undefined
  if (!sourceExists) {
    sqlite.prepare(
      `INSERT OR IGNORE INTO trust_domains (
        id, name, issuer, audience, identity_subject, trust_policy, status,
        rotated_at, revoked_at, created_at, updated_at
      ) VALUES (
        @id, @name, @issuer, @audience, @identitySubject, @trustPolicy, @status,
        @rotatedAt, @revokedAt, @createdAt, @updatedAt
      )`,
    ).run({
      id: sourceDomainId,
      name: 'Browser Validation Source Trust',
      issuer: 'agenthub',
      audience: 'partner',
      identitySubject: 'workload/browser-validation',
      trustPolicy: '{"allow":["mesh"]}',
      status: 'active',
      rotatedAt: null,
      revokedAt: null,
      createdAt: now + 1,
      updatedAt: now + 1,
    })
  }

  const targetExists = sqlite
    .prepare('SELECT 1 FROM trust_domains WHERE id = ? LIMIT 1')
    .get(targetDomainId) as { '1': number } | undefined
  if (!targetExists) {
    sqlite.prepare(
      `INSERT OR IGNORE INTO trust_domains (
        id, name, issuer, audience, identity_subject, trust_policy, status,
        rotated_at, revoked_at, created_at, updated_at
      ) VALUES (
        @id, @name, @issuer, @audience, @identitySubject, @trustPolicy, @status,
        @rotatedAt, @revokedAt, @createdAt, @updatedAt
      )`,
    ).run({
      id: targetDomainId,
      name: 'Browser Validation Target Trust',
      issuer: 'agenthub',
      audience: 'partner',
      identitySubject: 'workload/browser-validation-target',
      trustPolicy: '{"allow":["mesh"]}',
      status: 'active',
      rotatedAt: null,
      revokedAt: null,
      createdAt: now + 2,
      updatedAt: now + 2,
    })
  }

  const domainRows = sqlite
    .prepare('SELECT id FROM trust_domains ORDER BY created_at ASC LIMIT 2')
    .all() as { id: string }[]
  const sourceId = domainRows.find((row) => row.id === sourceDomainId)?.id ?? sourceDomainId
  const targetId = domainRows.find((row) => row.id === targetDomainId)?.id ?? targetDomainId

  const contractCount = sqlite.prepare('SELECT COUNT(*) AS count FROM trust_contracts').get() as {
    count: number
  }
  if (contractCount.count === 0) {
    const insertContract = sqlite.prepare(`
      INSERT OR IGNORE INTO trust_contracts (
        id, trust_domain_id, policy_name, scope, policy_json, status, expires_at,
        manual_override_by, manual_override_reason, conflict_note, created_at, updated_at
      ) VALUES (
        @id, @trustDomainId, @policyName, @scope, @policyJson, @status, @expiresAt,
        @manualOverrideBy, @manualOverrideReason, @conflictNote, @createdAt, @updatedAt
      )
    `)

    insertContract.run({
      id: 'tct-browser-primary',
      trustDomainId: sourceId,
      policyName: 'Partner Mesh Contract',
      scope: 'mesh/delegation',
      policyJson: JSON.stringify({
        allow: ['delegation', 'replay'],
        deny: ['bulk-export'],
      }),
      status: 'active',
      expiresAt: contractNow + 7 * 86400000,
      manualOverrideBy: null,
      manualOverrideReason: null,
      conflictNote: null,
      createdAt: contractNow,
      updatedAt: contractNow,
    })

    insertContract.run({
      id: 'tct-browser-override',
      trustDomainId: targetId,
      policyName: 'Target Trust Override',
      scope: 'execution/runtime',
      policyJson: JSON.stringify({
        allow: ['execute'],
        require: ['attestation'],
      }),
      status: 'overridden',
      expiresAt: contractNow + 2 * 86400000,
      manualOverrideBy: 'ag_orchestrator',
      manualOverrideReason: 'Browser validation override',
      conflictNote: 'Scope overlaps with partner mesh contract',
      createdAt: contractNow + 1,
      updatedAt: contractNow + 1,
    })
  }

  const routeCount = sqlite.prepare('SELECT COUNT(*) AS count FROM federated_mesh_routes').get() as {
    count: number
  }
  if (routeCount.count === 0) {
    const protocolHubRow = sqlite
      .prepare('SELECT id FROM protocol_hub_connections ORDER BY created_at ASC LIMIT 1')
      .get() as { id: string } | undefined
    const insertRoute = sqlite.prepare(`
      INSERT OR IGNORE INTO federated_mesh_routes (
        id, source_domain_id, target_domain_id, protocol_hub_connection_id,
        delegation_chain, routing_mode, failover_strategy, status, last_decision,
        last_error, replay_cursor, created_at, updated_at
      ) VALUES (
        @id, @sourceDomainId, @targetDomainId, @protocolHubConnectionId,
        @delegationChain, @routingMode, @failoverStrategy, @status, @lastDecision,
        @lastError, @replayCursor, @createdAt, @updatedAt
      )
    `)

    insertRoute.run({
      id: 'fmr-browser-auto-primary',
      sourceDomainId: sourceId,
      targetDomainId: targetId,
      protocolHubConnectionId: protocolHubRow?.id ?? null,
      delegationChain: JSON.stringify(['policy-check', 'primary-route']),
      routingMode: 'primary',
      failoverStrategy: 'retry',
      status: 'active',
      lastDecision: 'auto-routing engaged',
      lastError: null,
      replayCursor: 'cursor-2026-07-11-0001',
      createdAt: now + 3,
      updatedAt: now + 3,
    })

    insertRoute.run({
      id: 'fmr-browser-manual-fallback',
      sourceDomainId: targetId,
      targetDomainId: sourceId,
      protocolHubConnectionId: protocolHubRow?.id ?? null,
      delegationChain: JSON.stringify(['policy-check', 'manual-fallback']),
      routingMode: 'manual',
      failoverStrategy: 'rollback',
      status: 'failed',
      lastDecision: 'manual override after evaluation',
      lastError: 'Evaluation confidence dropped below threshold',
      replayCursor: 'cursor-2026-07-11-0002',
      createdAt: now + 4,
      updatedAt: now + 4,
    })
  }
}

function ensureAutoRouterSeeds(sqlite: Database.Database): void {
  const routeCount = sqlite.prepare('SELECT COUNT(*) AS count FROM federated_mesh_routes').get() as {
    count: number
  }
  if (routeCount.count > 0) return

  const now = Date.now()
  const domainRows = sqlite
    .prepare('SELECT id FROM trust_domains ORDER BY created_at ASC LIMIT 2')
    .all() as { id: string }[]
  if (domainRows.length < 2) return

  const insert = sqlite.prepare(`
    INSERT INTO federated_mesh_routes (
      id, source_domain_id, target_domain_id, protocol_hub_connection_id,
      delegation_chain, routing_mode, failover_strategy, status, last_decision,
      last_error, replay_cursor, created_at, updated_at
    ) VALUES (
      @id, @sourceDomainId, @targetDomainId, @protocolHubConnectionId,
      @delegationChain, @routingMode, @failoverStrategy, @status, @lastDecision,
      @lastError, @replayCursor, @createdAt, @updatedAt
    )
  `)

  insert.run({
    id: 'fmr-browser-auto-primary',
    sourceDomainId: domainRows[0].id,
    targetDomainId: domainRows[1].id,
    protocolHubConnectionId: null,
    delegationChain: JSON.stringify(['policy-check', 'primary-route']),
    routingMode: 'primary',
    failoverStrategy: 'retry',
    status: 'active',
    lastDecision: 'auto-routing engaged',
    lastError: null,
    replayCursor: 'cursor-2026-07-11-0001',
    createdAt: now + 1,
    updatedAt: now + 1,
  })

  insert.run({
    id: 'fmr-browser-manual-fallback',
    sourceDomainId: domainRows[1].id,
    targetDomainId: domainRows[0].id,
    protocolHubConnectionId: null,
    delegationChain: JSON.stringify(['policy-check', 'manual-fallback']),
    routingMode: 'manual',
    failoverStrategy: 'rollback',
    status: 'failed',
    lastDecision: 'manual override after evaluation',
    lastError: 'Evaluation confidence dropped below threshold',
    replayCursor: 'cursor-2026-07-11-0002',
    createdAt: now + 2,
    updatedAt: now + 2,
  })
}

function ensureSettlementSeeds(sqlite: Database.Database): void {
  const settlementCount = sqlite.prepare('SELECT COUNT(*) AS count FROM settlement_records').get() as {
    count: number
  }
  if (settlementCount.count > 0) return

  const routeRow = sqlite
    .prepare('SELECT id FROM federated_mesh_routes ORDER BY created_at ASC LIMIT 1')
    .get() as { id: string } | undefined
  const now = Date.now()
  const insert = sqlite.prepare(`
    INSERT INTO settlement_records (
      id, mesh_route_id, partner_name, usage_window_start_at, usage_window_end_at,
      usage_units, currency, amount_micros, invoice_number, evidence_ref, status,
      disputed_at, settled_at, created_at, updated_at
    ) VALUES (
      @id, @meshRouteId, @partnerName, @usageWindowStartAt, @usageWindowEndAt,
      @usageUnits, @currency, @amountMicros, @invoiceNumber, @evidenceRef, @status,
      @disputedAt, @settledAt, @createdAt, @updatedAt
    )
  `)

  insert.run({
    id: 'smt-browser-settled',
    meshRouteId: routeRow?.id ?? null,
    partnerName: 'Browser Validation Partner Mesh',
    usageWindowStartAt: now - 7 * 86400000,
    usageWindowEndAt: now - 6 * 86400000,
    usageUnits: 128.5,
    currency: 'USD',
    amountMicros: 3425000,
    invoiceNumber: 'INV-BROWSER-001',
    evidenceRef: 'release-manifest/browser-validation#usage-001',
    status: 'settled',
    disputedAt: null,
    settledAt: now + 1,
    createdAt: now + 1,
    updatedAt: now + 1,
  })

  insert.run({
    id: 'smt-browser-pending',
    meshRouteId: routeRow?.id ?? null,
    partnerName: 'Partner Mesh Pilot',
    usageWindowStartAt: now - 3 * 86400000,
    usageWindowEndAt: now - 2 * 86400000,
    usageUnits: 64,
    currency: 'USD',
    amountMicros: 1980000,
    invoiceNumber: null,
    evidenceRef: 'release-manifest/browser-validation#usage-002',
    status: 'pending',
    disputedAt: null,
    settledAt: null,
    createdAt: now + 2,
    updatedAt: now + 2,
  })
}

function ensureBillingLedgerSeeds(sqlite: Database.Database): void {
  const budgetCount = sqlite.prepare('SELECT COUNT(*) AS count FROM billing_budgets').get() as {
    count: number
  }
  const costCount = sqlite.prepare('SELECT COUNT(*) AS count FROM billing_cost_records').get() as {
    count: number
  }
  if (budgetCount.count > 0 && costCount.count > 0) return

  const now = Date.now()
  const insertBudget = sqlite.prepare(`
    INSERT OR IGNORE INTO billing_budgets (
      id, project_id, name, limit_micros, used_micros, period,
      alert_threshold, enabled, created_at, updated_at
    ) VALUES (
      @id, @projectId, @name, @limitMicros, @usedMicros, @period,
      @alertThreshold, @enabled, @createdAt, @updatedAt
    )
  `)

  insertBudget.run({
    id: 'bud_default',
    projectId: 'proj_default',
    name: 'Default Monthly Budget',
    limitMicros: 10_000_000,
    usedMicros: 344_800,
    period: 'monthly',
    alertThreshold: 80,
    enabled: 1,
    createdAt: now - 7 * 86400000,
    updatedAt: now,
  })

  const insertCost = sqlite.prepare(`
    INSERT OR IGNORE INTO billing_cost_records (
      id, project_id, provider, model, tokens_input, tokens_output,
      cost_micros, currency, timestamp
    ) VALUES (
      @id, @projectId, @provider, @model, @tokensInput, @tokensOutput,
      @costMicros, @currency, @timestamp
    )
  `)

  insertCost.run({
    id: 'cost_001',
    projectId: 'proj_default',
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    tokensInput: 1500,
    tokensOutput: 3200,
    costMicros: 84_500,
    currency: 'USD',
    timestamp: now - 3_600_000,
  })
  insertCost.run({
    id: 'cost_002',
    projectId: 'proj_default',
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    tokensInput: 2800,
    tokensOutput: 5100,
    costMicros: 152_300,
    currency: 'USD',
    timestamp: now - 7_200_000,
  })
  insertCost.run({
    id: 'cost_003',
    projectId: 'proj_default',
    provider: 'openai',
    model: 'gpt-4o',
    tokensInput: 4200,
    tokensOutput: 1800,
    costMicros: 108_000,
    currency: 'USD',
    timestamp: now - 86_400_000,
  })
}

function ensureTrustedMarketplaceSeeds(sqlite: Database.Database): void {
  const marketplaceCount = sqlite
    .prepare('SELECT COUNT(*) AS count FROM trusted_marketplace_entries')
    .get() as { count: number }
  if (marketplaceCount.count > 0) return

  const now = Date.now()
  const insert = sqlite.prepare(`
    INSERT INTO trusted_marketplace_entries (
      id, package_name, publisher, version, artifact_digest, signature_status,
      sbom_status, certification_status, revocation_status, provenance_ref, notes,
      created_at, updated_at
    ) VALUES (
      @id, @packageName, @publisher, @version, @artifactDigest, @signatureStatus,
      @sbomStatus, @certificationStatus, @revocationStatus, @provenanceRef, @notes,
      @createdAt, @updatedAt
    )
  `)

  insert.run({
    id: 'tmk-browser-signed',
    packageName: 'Browser Validation Connector Pack',
    publisher: 'Browser Validation Partner',
    version: '1.0.0',
    artifactDigest: 'sha256:browser-marketplace-signed',
    signatureStatus: 'signed',
    sbomStatus: 'ready',
    certificationStatus: 'certified',
    revocationStatus: 'active',
    provenanceRef: 'release-manifest/browser-validation',
    notes: 'Signed package with SBOM and certification evidence attached.',
    createdAt: now + 1,
    updatedAt: now + 1,
  })

  insert.run({
    id: 'tmk-browser-revoked',
    packageName: 'Partner Adapter Draft',
    publisher: 'Browser Validation Partner',
    version: '0.9.0',
    artifactDigest: 'sha256:browser-marketplace-revoked',
    signatureStatus: 'unsigned',
    sbomStatus: 'pending',
    certificationStatus: 'review',
    revocationStatus: 'revoked',
    provenanceRef: 'provenance/browser-validation-draft',
    notes: 'Revoked after signature rotation and certification review.',
    createdAt: now + 2,
    updatedAt: now + 2,
  })
}

function ensureSovereignDataSeeds(sqlite: Database.Database): void {
  const policyCount = sqlite.prepare('SELECT COUNT(*) AS count FROM sovereign_data_policies').get() as {
    count: number
  }
  if (policyCount.count > 0) return

  const now = Date.now()
  const insert = sqlite.prepare(`
    INSERT INTO sovereign_data_policies (
      id, data_domain, residency_region, retention_days, deletion_mode,
      lineage_scope, export_allowed, encryption_profile, status, notes,
      created_at, updated_at
    ) VALUES (
      @id, @dataDomain, @residencyRegion, @retentionDays, @deletionMode,
      @lineageScope, @exportAllowed, @encryptionProfile, @status, @notes,
      @createdAt, @updatedAt
    )
  `)

  insert.run({
    id: 'sdp-browser-artifacts',
    dataDomain: 'Artifacts',
    residencyRegion: 'ap-east-1',
    retentionDays: 30,
    deletionMode: 'approval-gated',
    lineageScope: 'project -> conversation -> artifact',
    exportAllowed: 0,
    encryptionProfile: 'AES-256-GCM + KMS envelope',
    status: 'active',
    notes: 'Primary artifact residency policy for browser validation.',
    createdAt: now + 1,
    updatedAt: now + 1,
  })

  insert.run({
    id: 'sdp-browser-attachments',
    dataDomain: 'Attachments',
    residencyRegion: 'eu-west-1',
    retentionDays: 14,
    deletionMode: 'automatic',
    lineageScope: 'conversation -> attachment',
    exportAllowed: 0,
    encryptionProfile: 'AES-256-GCM + per-tenant key',
    status: 'active',
    notes: 'Attachment deletion follows the local cleanup workflow.',
    createdAt: now + 2,
    updatedAt: now + 2,
  })
}

function ensureMultiClusterSeeds(sqlite: Database.Database): void {
  const clusterCount = sqlite.prepare('SELECT COUNT(*) AS count FROM multi_cluster_sites').get() as {
    count: number
  }
  if (clusterCount.count > 0) return

  const now = Date.now()
  const insert = sqlite.prepare(`
    INSERT INTO multi_cluster_sites (
      id, cluster_name, region, provider, namespace_prefix, placement_mode,
      workload_count, desired_replicas, current_replicas, drift_status,
      rollback_revision, status, notes, created_at, updated_at
    ) VALUES (
      @id, @clusterName, @region, @provider, @namespacePrefix, @placementMode,
      @workloadCount, @desiredReplicas, @currentReplicas, @driftStatus,
      @rollbackRevision, @status, @notes, @createdAt, @updatedAt
    )
  `)

  insert.run({
    id: 'mcs-primary-ap-east',
    clusterName: 'Primary AP Cluster',
    region: 'ap-east-1',
    provider: 'cloudnativepg',
    namespacePrefix: 'agenthub-ap',
    placementMode: 'primary',
    workloadCount: 18,
    desiredReplicas: 3,
    currentReplicas: 3,
    driftStatus: 'synced',
    rollbackRevision: 'rev-2026-07-10-0012',
    status: 'ready',
    notes: 'Primary placement target for the AP tenant cohort.',
    createdAt: now + 1,
    updatedAt: now + 1,
  })

  insert.run({
    id: 'mcs-secondary-eu-west',
    clusterName: 'Secondary EU Cluster',
    region: 'eu-west-1',
    provider: 'cloudnativepg',
    namespacePrefix: 'agenthub-eu',
    placementMode: 'replica',
    workloadCount: 11,
    desiredReplicas: 2,
    currentReplicas: 1,
    driftStatus: 'drifted',
    rollbackRevision: 'rev-2026-07-09-0008',
    status: 'degraded',
    notes: 'Replica lag detected; rollback revision pinned for rehearsal.',
    createdAt: now + 2,
    updatedAt: now + 2,
  })
}

function ensureProtocolLabSeeds(sqlite: Database.Database): void {
  const experimentCount = sqlite.prepare('SELECT COUNT(*) AS count FROM protocol_lab_experiments').get() as {
    count: number
  }
  if (experimentCount.count > 0) return

  const now = Date.now()
  const insert = sqlite.prepare(`
    INSERT INTO protocol_lab_experiments (
      id, experiment_name, protocol_family, vector_name, sandbox_scope, status,
      conformance_score, last_run_at, notes, created_at, updated_at
    ) VALUES (
      @id, @experimentName, @protocolFamily, @vectorName, @sandboxScope, @status,
      @conformanceScore, @lastRunAt, @notes, @createdAt, @updatedAt
    )
  `)

  insert.run({
    id: 'plx-protocol-hub-a2a',
    experimentName: 'A2A handshake conformance',
    protocolFamily: 'A2A',
    vectorName: 'handshake-v1',
    sandboxScope: 'lab/internal',
    status: 'passed',
    conformanceScore: 96,
    lastRunAt: now + 1,
    notes: 'Validated version negotiation and compatibility response shape.',
    createdAt: now + 1,
    updatedAt: now + 1,
  })

  insert.run({
    id: 'plx-protocol-mcp-stream',
    experimentName: 'MCP stream backpressure',
    protocolFamily: 'MCP',
    vectorName: 'stream-flow-v2',
    sandboxScope: 'lab/internal',
    status: 'running',
    conformanceScore: 84,
    lastRunAt: now + 2,
    notes: 'Focused on streaming tool responses and retry handling.',
    createdAt: now + 2,
    updatedAt: now + 2,
  })
}

export function bootstrapDatabase(sqlite: Database.Database): void {
  ensureSchema(sqlite)
  ensureBuiltinAgents(sqlite)
  upgradeBuiltinAgents(sqlite)
  ensureBuiltinSkills(sqlite)
  ensureProtocolHubSeeds(sqlite)
  ensureV7TrustRuntimeSeeds(sqlite)
  ensureSettlementSeeds(sqlite)
  ensureBillingLedgerSeeds(sqlite)
  ensureAutoRouterSeeds(sqlite)
  ensureProtocolLabSeeds(sqlite)
  ensureTrustedMarketplaceSeeds(sqlite)
  ensureSovereignDataSeeds(sqlite)
  ensureMultiClusterSeeds(sqlite)
}
