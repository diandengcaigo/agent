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

  // ─── PAAC agent_lifecycle_subjects / events ───────────────
  `CREATE TABLE IF NOT EXISTS agent_lifecycle_subjects (
    id TEXT PRIMARY KEY,
    subject_type TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    parent_id TEXT,
    owner_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    current_version INTEGER NOT NULL DEFAULT 1,
    state_transfer_bundle TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_agent_lifecycle_subject_type_status ON agent_lifecycle_subjects(subject_type, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_agent_lifecycle_subject_parent ON agent_lifecycle_subjects(parent_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS agent_lifecycle_events (
    event_ordinal INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    subject_id TEXT NOT NULL REFERENCES agent_lifecycle_subjects(id) ON DELETE CASCADE,
    subject_type TEXT NOT NULL,
    event_type TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    reason TEXT,
    evidence TEXT NOT NULL DEFAULT '[]',
    state_transfer_bundle TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_lifecycle_events_idempotency ON agent_lifecycle_events(subject_id, event_type, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_agent_lifecycle_events_subject_ordinal ON agent_lifecycle_events(subject_id, event_ordinal)`,
  `CREATE INDEX IF NOT EXISTS idx_agent_lifecycle_events_type_created ON agent_lifecycle_events(event_type, created_at)`,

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

  // ─── PAAC team_charters ─────────────────────────────
  `CREATE TABLE IF NOT EXISTS team_charters (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    team_name TEXT NOT NULL,
    mission TEXT NOT NULL,
    outcome_contract TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    authority_summary TEXT NOT NULL,
    capability_coverage TEXT NOT NULL DEFAULT '[]',
    exit_criteria TEXT NOT NULL DEFAULT '[]',
    readiness_status TEXT NOT NULL,
    readiness_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_team_charters_readiness ON team_charters(readiness_status, updated_at)`,

  // ─── PAAC project tasks ────────────────────────
  `CREATE TABLE IF NOT EXISTS project_tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'implementation',
    assignee_agent_id TEXT REFERENCES agents(id),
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

  // ─── PAAC work_intake_items ───────────────────────────────
  `CREATE TABLE IF NOT EXISTS work_intake_items (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    source_type TEXT NOT NULL DEFAULT 'idea',
    priority TEXT NOT NULL DEFAULT 'P2',
    cadence TEXT NOT NULL DEFAULT 'ad-hoc',
    status TEXT NOT NULL DEFAULT 'NEW',
    owner_id TEXT NOT NULL DEFAULT 'local-user',
    notes TEXT,
    linked_task_id TEXT REFERENCES project_tasks(id) ON DELETE SET NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_work_intake_project_status_priority ON work_intake_items(project_id, status, priority, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_work_intake_project_cadence ON work_intake_items(project_id, cadence, created_at)`,

  // ─── PAAC staffing_assignments ────────────────────────────
  `CREATE TABLE IF NOT EXISTS staffing_assignments (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    role_name TEXT NOT NULL,
    assignee_id TEXT NOT NULL,
    backup_assignee_id TEXT,
    capacity_percent INTEGER NOT NULL DEFAULT 100,
    handover_summary TEXT,
    dependency_team TEXT,
    dependency_contract TEXT,
    status TEXT NOT NULL DEFAULT 'OPEN',
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_staffing_assignments_project_status ON staffing_assignments(project_id, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_staffing_assignments_project_role ON staffing_assignments(project_id, role_name)`,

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

  // ─── PAAC decision_ledger_entries ─────────────────────────
  `CREATE TABLE IF NOT EXISTS decision_ledger_entries (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    authority_boundary TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    risk_level TEXT NOT NULL,
    evidence TEXT NOT NULL DEFAULT '[]',
    rollback_plan TEXT NOT NULL,
    escalation_tier INTEGER NOT NULL DEFAULT 1,
    decision_status TEXT NOT NULL DEFAULT 'PROPOSED',
    decision_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_decision_ledger_project_created ON decision_ledger_entries(project_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_decision_ledger_project_risk ON decision_ledger_entries(project_id, risk_level, escalation_tier)`,

  // ─── service_catalog_entries / service_catalog_bindings ───
  `CREATE TABLE IF NOT EXISTS service_catalog_entries (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    service_name TEXT NOT NULL,
    owning_team TEXT NOT NULL,
    contract_version TEXT NOT NULL,
    compatibility_window TEXT NOT NULL,
    slo_ms INTEGER NOT NULL,
    availability_target_bps INTEGER NOT NULL,
    contract_summary TEXT NOT NULL,
    consumer_teams TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_service_catalog_project_service ON service_catalog_entries(project_id, service_name)`,
  `CREATE INDEX IF NOT EXISTS idx_service_catalog_project_status ON service_catalog_entries(project_id, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_service_catalog_project_contract ON service_catalog_entries(project_id, contract_version, compatibility_window)`,
  `CREATE TABLE IF NOT EXISTS service_catalog_bindings (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    provider_service_id TEXT NOT NULL REFERENCES service_catalog_entries(id) ON DELETE CASCADE,
    consumer_project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    consumer_team TEXT NOT NULL,
    required_version TEXT NOT NULL,
    required_compatibility_window TEXT NOT NULL,
    binding_status TEXT NOT NULL DEFAULT 'requested',
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_service_catalog_binding ON service_catalog_bindings(project_id, provider_service_id, consumer_project_id)`,
  `CREATE INDEX IF NOT EXISTS idx_service_catalog_binding_project_status ON service_catalog_bindings(project_id, binding_status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_service_catalog_binding_provider_consumer ON service_catalog_bindings(provider_service_id, consumer_project_id)`,

  // ─── goal_intents / goal_links / goal_drift_events ───────
  `CREATE TABLE IF NOT EXISTS goal_intents (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    parent_goal_id TEXT REFERENCES goal_intents(id) ON DELETE SET NULL,
    rewrite_of_goal_id TEXT REFERENCES goal_intents(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'objective',
    status TEXT NOT NULL DEFAULT 'active',
    expected_project_status TEXT,
    expected_signals TEXT NOT NULL DEFAULT '[]',
    evidence TEXT NOT NULL DEFAULT '[]',
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    superseded_at INTEGER,
    resolved_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_goal_intents_project_status ON goal_intents(project_id, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_goal_intents_project_created ON goal_intents(project_id, created_at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_goal_intents_rewrite_of ON goal_intents(rewrite_of_goal_id) WHERE rewrite_of_goal_id IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS goal_links (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    from_goal_id TEXT NOT NULL REFERENCES goal_intents(id) ON DELETE CASCADE,
    to_goal_id TEXT NOT NULL REFERENCES goal_intents(id) ON DELETE CASCADE,
    relation TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_goal_links_relation ON goal_links(from_goal_id, to_goal_id, relation)`,
  `CREATE INDEX IF NOT EXISTS idx_goal_links_project ON goal_links(project_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS goal_drift_events (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    goal_id TEXT REFERENCES goal_intents(id) ON DELETE SET NULL,
    drift_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'low',
    status TEXT NOT NULL DEFAULT 'open',
    observed_project_status TEXT,
    expected_project_status TEXT,
    observed TEXT NOT NULL,
    expected TEXT NOT NULL,
    reason TEXT NOT NULL,
    suggested_rewrite TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    resolved_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_goal_drift_project_status ON goal_drift_events(project_id, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_goal_drift_goal ON goal_drift_events(goal_id, created_at)`,

  // ─── world_state_items ───────────────────────────────
  `CREATE TABLE IF NOT EXISTS world_state_items (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    subject_type TEXT NOT NULL,
    subject_key TEXT NOT NULL,
    desired_state TEXT NOT NULL,
    observed_state TEXT NOT NULL DEFAULT '{}',
    reconciliation_state TEXT NOT NULL DEFAULT 'desired' CHECK(reconciliation_state IN ('desired','observed','drifted')),
    drift_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    observed_at INTEGER,
    reconciled_at INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_world_state_items_subject ON world_state_items(project_id, subject_type, subject_key)`,
  `CREATE INDEX IF NOT EXISTS idx_world_state_items_project_state ON world_state_items(project_id, reconciliation_state, updated_at)`,

  // ─── workflow_ownerships / workflow_ownership_events ─────
  `CREATE TABLE IF NOT EXISTS workflow_ownerships (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scope_type TEXT NOT NULL CHECK(scope_type IN ('project','conversation','workflow')),
    scope_key TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    owner_kind TEXT NOT NULL CHECK(owner_kind IN ('workflow','run','agent','system')),
    leader_state TEXT NOT NULL DEFAULT 'leader' CHECK(leader_state IN ('leader','contended','released')),
    epoch INTEGER NOT NULL DEFAULT 1,
    fencing_token INTEGER NOT NULL DEFAULT 1,
    lease_expires_at INTEGER,
    heartbeat_at INTEGER,
    last_claimed_at INTEGER,
    last_released_at INTEGER,
    release_reason TEXT,
    contention_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_workflow_ownership_scope ON workflow_ownerships(project_id, scope_type, scope_key)`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_ownership_project_state ON workflow_ownerships(project_id, leader_state, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_ownership_lease ON workflow_ownerships(lease_expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_ownership_owner ON workflow_ownerships(owner_id, epoch)`,
  `CREATE TABLE IF NOT EXISTS workflow_ownership_events (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    ownership_id TEXT REFERENCES workflow_ownerships(id) ON DELETE SET NULL,
    scope_type TEXT NOT NULL CHECK(scope_type IN ('project','conversation','workflow')),
    scope_key TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK(event_type IN ('claimed','renewed','released','contended','fenced','expired')),
    owner_id TEXT NOT NULL,
    owner_kind TEXT NOT NULL CHECK(owner_kind IN ('workflow','run','agent','system')),
    epoch INTEGER NOT NULL,
    fencing_token INTEGER NOT NULL,
    lease_expires_at INTEGER,
    reason TEXT,
    details TEXT NOT NULL DEFAULT '{}',
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_ownership_events_project_created ON workflow_ownership_events(project_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_ownership_events_scope ON workflow_ownership_events(project_id, scope_type, scope_key, created_at)`,

  // ─── global_admission_requests ────────────────────────────
  `CREATE TABLE IF NOT EXISTS global_admission_requests (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scope_type TEXT NOT NULL CHECK(scope_type IN ('project','conversation','workflow','task','agent')),
    scope_key TEXT NOT NULL,
    resource_class TEXT NOT NULL DEFAULT 'global',
    priority TEXT NOT NULL DEFAULT 'P2' CHECK(priority IN ('P0','P1','P2','P3')),
    requested_units INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','admitted','released','denied')),
    requester_id TEXT NOT NULL,
    queue_order INTEGER NOT NULL DEFAULT 0,
    lease_expires_at INTEGER,
    admitted_at INTEGER,
    released_at INTEGER,
    decision_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_global_admission_resource_status ON global_admission_requests(resource_class, status, priority, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_global_admission_project_status ON global_admission_requests(project_id, status, priority, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_global_admission_lease ON global_admission_requests(lease_expires_at)`,

  // ─── shared_resource_reservations / arbitration events ─────────
  `CREATE TABLE IF NOT EXISTS shared_resource_reservations (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scope_type TEXT NOT NULL CHECK(scope_type IN ('project','conversation','workflow','task','agent')),
    scope_key TEXT NOT NULL,
    resource_type TEXT NOT NULL CHECK(resource_type IN ('worktree','db_migration','browser_session','cloud_resource','api_quota')),
    resource_key TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    budget_units INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','admitted','released','denied')),
    queue_order INTEGER NOT NULL DEFAULT 0,
    lease_expires_at INTEGER,
    admitted_at INTEGER,
    released_at INTEGER,
    decision_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_shared_resource_reservation_scope ON shared_resource_reservations(project_id, scope_type, scope_key)`,
  `CREATE INDEX IF NOT EXISTS idx_shared_resource_reservation_type_status ON shared_resource_reservations(resource_type, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_shared_resource_reservation_lease ON shared_resource_reservations(lease_expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_shared_resource_reservation_project ON shared_resource_reservations(project_id, resource_type, status)`,
  `CREATE TABLE IF NOT EXISTS shared_resource_arbitration_events (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    reservation_id TEXT REFERENCES shared_resource_reservations(id) ON DELETE SET NULL,
    scope_type TEXT NOT NULL CHECK(scope_type IN ('project','conversation','workflow','task','agent')),
    scope_key TEXT NOT NULL,
    resource_type TEXT NOT NULL CHECK(resource_type IN ('worktree','db_migration','browser_session','cloud_resource','api_quota')),
    resource_key TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK(event_type IN ('requested','admitted','released','denied','renewed')),
    owner_id TEXT NOT NULL,
    budget_units INTEGER NOT NULL DEFAULT 1,
    lease_expires_at INTEGER,
    reason TEXT,
    details TEXT NOT NULL DEFAULT '{}',
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_shared_resource_arbitration_events_project_created ON shared_resource_arbitration_events(project_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_shared_resource_arbitration_events_resource ON shared_resource_arbitration_events(resource_type, resource_key, created_at)`,

  // ─── epistemic_ledger_entries / epistemic_calibration_events ─────────
  `CREATE TABLE IF NOT EXISTS epistemic_ledger_entries (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    subject_type TEXT NOT NULL,
    subject_key TEXT NOT NULL,
    statement TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'unknown' CHECK(kind IN ('fact','assumption','unknown','hypothesis')),
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','rejected')),
    confidence INTEGER NOT NULL DEFAULT 50,
    calibration_state TEXT NOT NULL DEFAULT 'uncalibrated' CHECK(calibration_state IN ('uncalibrated','calibrated','overconfident','underconfident')),
    evidence TEXT NOT NULL DEFAULT '[]',
    rationale TEXT,
    unknown_reason TEXT,
    observed_outcome TEXT NOT NULL DEFAULT 'unknown' CHECK(observed_outcome IN ('confirmed','disconfirmed','mixed','unknown')),
    calibration_delta INTEGER,
    calibrated_at INTEGER,
    resolved_at INTEGER,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_epistemic_ledger_subject_statement ON epistemic_ledger_entries(project_id, subject_type, subject_key, statement)`,
  `CREATE INDEX IF NOT EXISTS idx_epistemic_ledger_project_status ON epistemic_ledger_entries(project_id, status, kind, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_epistemic_ledger_calibration ON epistemic_ledger_entries(project_id, calibration_state, confidence)`,
  `CREATE TABLE IF NOT EXISTS epistemic_calibration_events (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    entry_id TEXT NOT NULL REFERENCES epistemic_ledger_entries(id) ON DELETE CASCADE,
    outcome TEXT NOT NULL CHECK(outcome IN ('confirmed','disconfirmed','mixed')),
    expected_confidence INTEGER NOT NULL,
    observed_confidence INTEGER NOT NULL,
    delta INTEGER NOT NULL,
    calibration_state TEXT NOT NULL CHECK(calibration_state IN ('calibrated','overconfident','underconfident')),
    evidence TEXT NOT NULL DEFAULT '[]',
    notes TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_epistemic_calibration_project_created ON epistemic_calibration_events(project_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_epistemic_calibration_entry ON epistemic_calibration_events(entry_id, created_at)`,

  // ─── workload_identity_envelopes ───────────────────────────
  `CREATE TABLE IF NOT EXISTS workload_identity_envelopes (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    audience TEXT NOT NULL,
    scope TEXT NOT NULL DEFAULT '[]',
    claims TEXT NOT NULL,
    signature TEXT NOT NULL,
    key_id TEXT NOT NULL,
    issued_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    consumed_at INTEGER,
    revoked_at INTEGER,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_workload_identity_envelopes_project_jti ON workload_identity_envelopes(project_id, id)`,
  `CREATE INDEX IF NOT EXISTS idx_workload_identity_envelopes_project_expires ON workload_identity_envelopes(project_id, expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workload_identity_envelopes_project_consumed ON workload_identity_envelopes(project_id, consumed_at, expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workload_identity_envelopes_audience ON workload_identity_envelopes(audience, expires_at)`,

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

  // ─── worker_nodes ───────────────────────────────
  `CREATE TABLE IF NOT EXISTS worker_nodes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'standby' CHECK(status IN ('online','busy','standby','offline')),
    capability_tags TEXT NOT NULL DEFAULT '[]',
    lease_owner TEXT,
    heartbeat_at INTEGER NOT NULL,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_worker_nodes_status_heartbeat ON worker_nodes(status, heartbeat_at)`,
  `CREATE INDEX IF NOT EXISTS idx_worker_nodes_heartbeat ON worker_nodes(heartbeat_at)`,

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

  // ─── side_effect_ledger_entries ───────────────────────────
  `CREATE TABLE IF NOT EXISTS side_effect_ledger_entries (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    run_id TEXT NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
    agent_id TEXT REFERENCES agents(id),
    kind TEXT NOT NULL,
    subject TEXT NOT NULL,
    idempotency_key TEXT,
    state TEXT NOT NULL DEFAULT 'pending',
    compensation_state TEXT NOT NULL DEFAULT 'none',
    compensation_kind TEXT,
    request TEXT NOT NULL,
    result TEXT,
    error TEXT,
    compensation_request TEXT,
    compensation_result TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    applied_at INTEGER,
    resolved_at INTEGER,
    compensated_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_side_effect_ledger_conv_state ON side_effect_ledger_entries(conversation_id, state, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_side_effect_ledger_run ON side_effect_ledger_entries(run_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_side_effect_ledger_kind_subject ON side_effect_ledger_entries(kind, subject)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_side_effect_ledger_run_idempotency ON side_effect_ledger_entries(run_id, idempotency_key) WHERE idempotency_key IS NOT NULL`,

  // ─── workflow_migrations ───────────────────────────────
  `CREATE TABLE IF NOT EXISTS workflow_migrations (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    source_run_id TEXT NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
    source_workflow_id TEXT REFERENCES durable_workflow_instances(id) ON DELETE SET NULL,
    target_run_id TEXT REFERENCES agent_runs(id) ON DELETE SET NULL,
    target_workflow_name TEXT NOT NULL,
    target_agent_id TEXT REFERENCES agents(id),
    strategy TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'prepared',
    state_transfer_bundle TEXT NOT NULL,
    reason TEXT NOT NULL,
    error TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    applied_at INTEGER,
    finished_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_migrations_conv_status ON workflow_migrations(conversation_id, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_migrations_source_run ON workflow_migrations(source_run_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workflow_migrations_target_run ON workflow_migrations(target_run_id)`,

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

  // ─── api_rate_limits ─────────────────────────
  `CREATE TABLE IF NOT EXISTS api_rate_limits (
    id TEXT PRIMARY KEY,
    bucket TEXT NOT NULL,
    client_key TEXT NOT NULL,
    window_started_at INTEGER NOT NULL,
    window_expires_at INTEGER NOT NULL,
    request_count INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_api_rate_limits_bucket_client_window ON api_rate_limits(bucket, client_key, window_started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_api_rate_limits_expires ON api_rate_limits(window_expires_at)`,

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

  // ─── project_memory_governance ────────────────────────────
  `CREATE TABLE IF NOT EXISTS project_memory_governance (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    memory_id TEXT NOT NULL REFERENCES project_memories(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    reason TEXT,
    revoked_by TEXT,
    expires_at INTEGER,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_project_memory_governance_project_memory ON project_memory_governance(project_id, memory_id)`,
  `CREATE INDEX IF NOT EXISTS idx_project_memory_governance_project_status ON project_memory_governance(project_id, status, updated_at)`,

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

  // ─── durable_workflow_instances ───────────────────────────
  `CREATE TABLE IF NOT EXISTS durable_workflow_instances (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    run_id TEXT NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
    workflow_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    lease_owner TEXT,
    lease_expires_at INTEGER,
    heartbeat_at INTEGER,
    recovery_cursor INTEGER NOT NULL DEFAULT 0,
    last_signal TEXT,
    error TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    finished_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_durable_workflow_conv_status ON durable_workflow_instances(conversation_id, status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_durable_workflow_lease ON durable_workflow_instances(lease_expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_durable_workflow_run ON durable_workflow_instances(run_id)`,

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
    INSERT OR IGNORE INTO agents (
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
