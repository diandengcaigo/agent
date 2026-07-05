/**
 * Drizzle schema — 与 specs/01-core-entities.md 对应。
 *
 * 修改本文件后必须运行 `pnpm db:push` 同步到 SQLite。
 */

import { isNotNull, sql } from 'drizzle-orm'
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type {
  AdapterName,
  AgentHandoffRequest,
  ArtifactContent,
  ArtifactType,
  DispatchPlanItem,
  DispatchTaskState,
  MessagePart,
  ModelProvider,
  PendingHandoff,
  RiskLevel,
  RiskReason,
  TaskEvent,
} from '@/shared/types'

// ─── Agents ──────────────────────────────────────────────────
export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  avatar: text('avatar').notNull(),
  description: text('description').notNull(),
  capabilities: text('capabilities', { mode: 'json' }).$type<string[]>().notNull(),

  systemPrompt: text('system_prompt').notNull(),
  adapterName: text('adapter_name').$type<AdapterName>().notNull(),

  modelProvider: text('model_provider').$type<ModelProvider>(),
  modelId: text('model_id'),
  /**
   * 该 agent 单独的 API key。优先级高于 app_settings / env var。
   * Codex adapter 会把最终 key 注入隔离 CODEX_HOME 下的 SDK runtime。
   */
  apiKey: text('api_key'),

  /**
   * 该 agent 单独的 API base URL。
   * NULL 表示走 adapter 默认 endpoint；Claude Code 还可走 app_settings.anthropicBaseUrl。
   * 配合 apiKey 一起用：base URL 非空时，SDK adapter 会把 apiKey 作为对应 token 传入。
   * Codex 只支持 Codex/Responses 兼容 endpoint，Chat Completions-only provider 需走 custom。
   */
  apiBaseUrl: text('api_base_url'),

  toolNames: text('tool_names', { mode: 'json' }).$type<string[]>().notNull(),
  workspacePathAllowlist: text('workspace_path_allowlist', { mode: 'json' })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),

  isBuiltin: integer('is_builtin', { mode: 'boolean' }).notNull().default(false),
  isOrchestrator: integer('is_orchestrator', { mode: 'boolean' }).notNull().default(false),
  supportsVision: integer('supports_vision', { mode: 'boolean' }).notNull().default(false),

  /** 启用的外部 MCP server ID 列表（JSON string array）。与 toolNames 语义一致。 */
  mcpServerIds: text('mcp_server_ids', { mode: 'json' })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),

  /** Agent 绑定的 skill ID 列表（JSON string array）。null/空数组 = 不使用 skill。 */
  skillIds: text('skill_ids', { mode: 'json' })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),

  createdAt: integer('created_at').notNull(),
})

// ─── MCP Servers ────────────────────────────────────────────
export const mcpServers = sqliteTable('mcp_servers', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  transport: text('transport', { enum: ['stdio', 'sse'] }).$type<'stdio' | 'sse'>().notNull(),
  command: text('command'),
  args: text('args', { mode: 'json' }).$type<string[]>(),
  env: text('env', { mode: 'json' }).$type<Record<string, string>>(),
  url: text('url'),
  headers: text('headers', { mode: 'json' }).$type<Record<string, string>>(),
  authType: text('auth_type', { enum: ['none', 'oauth_client_credentials', 'oauth_authorization_code'] })
    .$type<'none' | 'oauth_client_credentials' | 'oauth_authorization_code'>()
    .notNull()
    .default('none'),
  oauthClientId: text('oauth_client_id'),
  oauthClientSecret: text('oauth_client_secret'),
  oauthScope: text('oauth_scope'),
  oauthRedirectUri: text('oauth_redirect_uri'),
  oauthState: text('oauth_state'),
  oauthCodeVerifier: text('oauth_code_verifier'),
  oauthTokens: text('oauth_tokens', { mode: 'json' }).$type<Record<string, unknown>>(),
  oauthDiscoveryState: text('oauth_discovery_state', { mode: 'json' }).$type<Record<string, unknown>>(),
  trust: text('trust', { enum: ['always', 'ask'] }).$type<'always' | 'ask'>().notNull().default('ask'),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull(),
})

// ─── Agent / Team Lifecycle ────────────────────────────────
export const agentLifecycleSubjects = sqliteTable(
  'agent_lifecycle_subjects',
  {
    id: text('id').primaryKey(),
    subjectType: text('subject_type', { enum: ['definition', 'version', 'instance', 'team'] }).notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    parentId: text('parent_id'),
    ownerId: text('owner_id').notNull(),
    status: text('status', { enum: ['draft', 'active', 'draining', 'terminated', 'retired'] })
      .notNull()
      .default('draft'),
    currentVersion: integer('current_version').notNull().default(1),
    stateTransferBundle: text('state_transfer_bundle', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'`),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_agent_lifecycle_subject_type_status').on(t.subjectType, t.status, t.updatedAt),
    index('idx_agent_lifecycle_subject_parent').on(t.parentId, t.createdAt),
  ],
)

export const agentLifecycleEvents = sqliteTable(
  'agent_lifecycle_events',
  {
    eventOrdinal: integer('event_ordinal').primaryKey({ autoIncrement: true }),
    id: text('id').notNull().unique(),
    subjectId: text('subject_id')
      .notNull()
      .references(() => agentLifecycleSubjects.id, { onDelete: 'cascade' }),
    subjectType: text('subject_type', { enum: ['definition', 'version', 'instance', 'team'] }).notNull(),
    eventType: text('event_type').notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    actorId: text('actor_id').notNull(),
    reason: text('reason'),
    evidence: text('evidence', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    stateTransferBundle: text('state_transfer_bundle', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'`),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_agent_lifecycle_events_idempotency').on(t.subjectId, t.eventType, t.createdAt),
    index('idx_agent_lifecycle_events_subject_ordinal').on(t.subjectId, t.eventOrdinal),
    index('idx_agent_lifecycle_events_type_created').on(t.eventType, t.createdAt),
  ],
)

// ─── Conversations ───────────────────────────────────────────
export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    mode: text('mode', { enum: ['single', 'group'] }).notNull(),
    agentIds: text('agent_ids', { mode: 'json' }).$type<string[]>().notNull(),
    /** 注入 LLM 长期上下文的重要消息（agent-runner 用，UI 暂未暴露入口）。 */
    pinnedMessageIds: text('pinned_message_ids', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    /** 用户的 UI 书签 —— 仅用于 outline 导航定位 / 高亮，不影响 LLM 上下文。 */
    bookmarkedMessageIds: text('bookmarked_message_ids', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    /** 置顶时间戳；NULL 表示未置顶。排序时 pinned 永远在前，相互按 pinnedAt desc。 */
    pinnedAt: integer('pinned_at'),

    /**
     * Agent 通过 fs_write 改文件时的审批策略：
     * 'review' — 写入前推送 fs_write.pending，让前端弹审批 dialog（默认）
     * 'auto'   — 直接写
     * 仅影响 agent；用户手动在 FileTab 编辑保存不走审批。
     */
    fsWriteApprovalMode: text('fs_write_approval_mode', { enum: ['auto', 'review'] })
      .notNull()
      .default('review'),

    /** 关联的 project ID。null 表示不属于任何 project（行为与 1.0 一致）。 */
    projectId: text('project_id'),
    /** 会话结束时是否自动生成复盘。默认启用。 */
    autoRetroEnabled: integer('auto_retro_enabled', { mode: 'boolean' }).notNull().default(true),

    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('idx_conv_updated').on(t.updatedAt)],
)

// ─── Messages ────────────────────────────────────────────────
export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),

    role: text('role', { enum: ['user', 'agent', 'system'] }).notNull(),
    agentId: text('agent_id').references(() => agents.id),

    parts: text('parts', { mode: 'json' }).$type<MessagePart[]>().notNull(),

    status: text('status', { enum: ['streaming', 'complete', 'error', 'aborted'] }).notNull(),
    parentMessageId: text('parent_message_id'),
    mentionedAgentIds: text('mentioned_agent_ids', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),

    runId: text('run_id'),

    /** 这条消息（单 LLM 响应）的 token 用量。null 表示 user 消息 / 不上报的 mock / 旧数据 */
    usage: text('usage', { mode: 'json' }).$type<MessageUsage>(),

    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('idx_messages_conv_created').on(t.conversationId, t.createdAt)],
)

/** Per-message token usage —— 比 RunUsage 略简，单条 LLM 响应级别。 */
export interface MessageUsage {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
}

// ─── Artifacts ───────────────────────────────────────────────
export const artifacts = sqliteTable(
  'artifacts',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),

    type: text('type').$type<ArtifactType>().notNull(),
    title: text('title').notNull(),
    content: text('content', { mode: 'json' }).$type<ArtifactContent>().notNull(),

    version: integer('version').notNull().default(1),
    parentArtifactId: text('parent_artifact_id'),

    createdByAgentId: text('created_by_agent_id')
      .notNull()
      .references(() => agents.id),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('idx_artifacts_conv').on(t.conversationId)],
)

// ─── Workspaces ──────────────────────────────────────────────
export const workspaces = sqliteTable('workspaces', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id')
    .notNull()
    .unique()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  rootPath: text('root_path').notNull(),
  /**
   * 'sandbox' — 隔离目录（.agenthub-data/workspaces/<convId>），默认
   * 'local'   — 绑定用户机器上的真实目录
   */
  mode: text('mode', { enum: ['sandbox', 'local'] }).notNull().default('sandbox'),
  /** mode='local' 时填，绝对路径；sandbox 时为 null */
  boundPath: text('bound_path'),
  createdAt: integer('created_at').notNull(),
})

// ─── PAAC Worker Registry ───────────────────────────────────
export const workerNodes = sqliteTable(
  'worker_nodes',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull().unique(),
    status: text('status', { enum: ['online', 'busy', 'standby', 'offline'] })
      .notNull()
      .default('standby'),
    capabilityTags: text('capability_tags', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    leaseOwner: text('lease_owner'),
    heartbeatAt: integer('heartbeat_at').notNull(),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_worker_nodes_status_heartbeat').on(t.status, t.heartbeatAt),
    index('idx_worker_nodes_heartbeat').on(t.heartbeatAt),
  ],
)

// ─── Attachments (会话文件库) ─────────────────────────────────
export const attachments = sqliteTable(
  'attachments',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),

    kind: text('kind', { enum: ['image', 'file'] }).notNull(),
    fileName: text('file_name').notNull(),
    filePath: text('file_path').notNull(),    // 相对 workspace.rootPath
    size: integer('size').notNull(),
    mimeType: text('mime_type').notNull(),

    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('idx_attachments_conv').on(t.conversationId)],
)

// ─── AgentRuns ───────────────────────────────────────────────
export const agentRuns = sqliteTable(
  'agent_runs',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id),
    triggerMessageId: text('trigger_message_id'),

    status: text('status', { enum: ['queued', 'running', 'complete', 'failed', 'aborted'] }).notNull(),
    error: text('error'),

    parentRunId: text('parent_run_id'),

    /** Token 使用量。run 完成时由 adapter 报告并由 AgentRunner 落库。null = 该 run 未上报（如 mock / 失败）。 */
    usage: text('usage', { mode: 'json' }).$type<RunUsage>(),

    startedAt: integer('started_at').notNull(),
    finishedAt: integer('finished_at'),
  },
  (t) => [index('idx_runs_parent').on(t.parentRunId)],
)

// ─── Durable Workflow Instances ───────────────────────────────
export const durableWorkflowInstances = sqliteTable(
  'durable_workflow_instances',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    runId: text('run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    workflowName: text('workflow_name').notNull(),
    status: text('status', { enum: ['queued', 'running', 'waiting', 'complete', 'failed', 'aborted', 'recovered'] })
      .notNull()
      .default('queued'),
    leaseOwner: text('lease_owner'),
    leaseExpiresAt: integer('lease_expires_at'),
    heartbeatAt: integer('heartbeat_at'),
    recoveryCursor: integer('recovery_cursor').notNull().default(0),
    lastSignal: text('last_signal'),
    error: text('error'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    finishedAt: integer('finished_at'),
  },
  (t) => [
    index('idx_durable_workflow_conv_status').on(t.conversationId, t.status, t.updatedAt),
    index('idx_durable_workflow_lease').on(t.leaseExpiresAt),
    index('idx_durable_workflow_run').on(t.runId),
  ],
)

// ─── Workflow Migrations ───────────────────────────────
export const workflowMigrations = sqliteTable(
  'workflow_migrations',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    sourceRunId: text('source_run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    sourceWorkflowId: text('source_workflow_id')
      .references(() => durableWorkflowInstances.id, { onDelete: 'set null' }),
    targetRunId: text('target_run_id').references(() => agentRuns.id, { onDelete: 'set null' }),
    targetWorkflowName: text('target_workflow_name').notNull(),
    targetAgentId: text('target_agent_id').references(() => agents.id),
    strategy: text('strategy', { enum: ['hot_swap', 'rollback', 'canary'] }).notNull(),
    status: text('status', { enum: ['prepared', 'applied', 'failed', 'rolled_back'] })
      .notNull()
      .default('prepared'),
    stateTransferBundle: text('state_transfer_bundle', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull(),
    reason: text('reason').notNull(),
    error: text('error'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    appliedAt: integer('applied_at'),
    finishedAt: integer('finished_at'),
  },
  (t) => [
    index('idx_workflow_migrations_conv_status').on(t.conversationId, t.status, t.updatedAt),
    index('idx_workflow_migrations_source_run').on(t.sourceRunId, t.createdAt),
    index('idx_workflow_migrations_target_run').on(t.targetRunId),
  ],
)

export const dispatchTasks = sqliteTable(
  'dispatch_tasks',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    parentRunId: text('parent_run_id').notNull(),
    childRunId: text('child_run_id'),
    taskId: text('task_id').notNull(),
    agentId: text('agent_id').references(() => agents.id),
    planItem: text('plan_item', { mode: 'json' }).$type<DispatchPlanItem>().notNull(),
    currentState: text('current_state').$type<DispatchTaskState>().notNull(),
    stateVersion: integer('state_version').notNull().default(0),
    lastEventSequence: integer('last_event_sequence').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_dispatch_tasks_conv').on(t.conversationId),
    index('idx_dispatch_tasks_parent').on(t.parentRunId),
    uniqueIndex('uq_dispatch_tasks_parent_task').on(t.parentRunId, t.taskId),
  ],
)

export const taskEvents = sqliteTable(
  'task_events',
  {
    eventOrdinal: integer('event_ordinal').primaryKey({ autoIncrement: true }),
    id: text('id').notNull().unique(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    dispatchTaskRowId: text('dispatch_task_row_id')
      .notNull()
      .references(() => dispatchTasks.id, { onDelete: 'cascade' }),
    runId: text('run_id').notNull(),
    taskId: text('task_id').notNull(),
    agentId: text('agent_id').references(() => agents.id),
    sequence: integer('sequence').notNull(),
    schemaVersion: integer('schema_version').notNull(),
    type: text('type').notNull(),
    actorType: text('actor_type').notNull(),
    actorId: text('actor_id'),
    correlationId: text('correlation_id').notNull(),
    causationId: text('causation_id'),
    idempotencyKey: text('idempotency_key'),
    payload: text('payload', { mode: 'json' }).$type<TaskEvent['payload']>().notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_task_events_task_sequence').on(t.dispatchTaskRowId, t.sequence),
    uniqueIndex('uq_task_events_task_idempotency')
      .on(t.dispatchTaskRowId, t.idempotencyKey)
      .where(isNotNull(t.idempotencyKey)),
    index('idx_task_events_conv_created').on(t.conversationId, t.createdAt),
    index('idx_task_events_conv_ordinal').on(t.conversationId, t.eventOrdinal),
  ],
)

export const pendingHandoffs = sqliteTable(
  'pending_handoffs',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    parentRunId: text('parent_run_id').notNull(),
    sourceTaskId: text('source_task_id').notNull(),
    fromAgentId: text('from_agent_id')
      .notNull()
      .references(() => agents.id),
    suggestedToAgentId: text('suggested_to_agent_id').references(() => agents.id),
    resolvedToAgentId: text('resolved_to_agent_id').references(() => agents.id),
    originalRequest: text('original_request', { mode: 'json' }).$type<AgentHandoffRequest>().notNull(),
    editableDraft: text('editable_draft', { mode: 'json' })
      .$type<PendingHandoff['editableDraft']>()
      .notNull(),
    agentSuggestedRisk: text('agent_suggested_risk').$type<PendingHandoff['agentSuggestedRisk']>(),
    systemRiskLevel: text('system_risk_level').$type<RiskLevel>().notNull(),
    systemRiskReasons: text('system_risk_reasons', { mode: 'json' }).$type<RiskReason[]>().notNull(),
    lineage: text('lineage', { mode: 'json' }).$type<string[]>().notNull(),
    handoffDepth: integer('handoff_depth').notNull(),
    requestKey: text('request_key').notNull(),
    dispatchKey: text('dispatch_key'),
    requestedEventId: text('requested_event_id').notNull(),
    pendingApprovalEventId: text('pending_approval_event_id'),
    status: text('status', { enum: ['pending', 'approved', 'rejected', 'dispatched'] }).notNull(),
    version: integer('version').notNull().default(0),
    resolvedBy: text('resolved_by'),
    dispatchedTaskId: text('dispatched_task_id'),
    dispatchAttemptedAt: integer('dispatch_attempted_at'),
    createdAt: integer('created_at').notNull(),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [
    index('idx_pending_handoffs_conv_status').on(t.conversationId, t.status),
    uniqueIndex('uq_pending_handoffs_request_key').on(t.requestKey),
    uniqueIndex('uq_pending_handoffs_dispatch_key')
      .on(t.dispatchKey)
      .where(isNotNull(t.dispatchKey)),
  ],
)

// ─── Side Effect Ledger / Outbox ─────────────────────────────
export const sideEffectLedgerEntries = sqliteTable(
  'side_effect_ledger_entries',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    runId: text('run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    agentId: text('agent_id').references(() => agents.id),
    kind: text('kind', {
      enum: ['file_write', 'command', 'artifact', 'mcp_tool'],
    }).notNull(),
    subject: text('subject').notNull(),
    idempotencyKey: text('idempotency_key'),
    state: text('state', {
      enum: ['pending', 'applied', 'rejected', 'failed', 'compensated', 'aborted'],
    })
      .notNull()
      .default('pending'),
    compensationState: text('compensation_state', {
      enum: ['none', 'ready', 'running', 'done', 'failed', 'unsupported'],
    })
      .notNull()
      .default('none'),
    compensationKind: text('compensation_kind', {
      enum: ['restore_file', 'noop', 'manual'],
    }),
    request: text('request', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    result: text('result', { mode: 'json' }).$type<Record<string, unknown> | null>(),
    error: text('error'),
    compensationRequest: text('compensation_request', { mode: 'json' }).$type<
      Record<string, unknown> | null
    >(),
    compensationResult: text('compensation_result', { mode: 'json' }).$type<
      Record<string, unknown> | null
    >(),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    appliedAt: integer('applied_at'),
    resolvedAt: integer('resolved_at'),
    compensatedAt: integer('compensated_at'),
  },
  (t) => [
    index('idx_side_effect_ledger_conv_state').on(t.conversationId, t.state, t.updatedAt),
    index('idx_side_effect_ledger_run').on(t.runId, t.createdAt),
    index('idx_side_effect_ledger_kind_subject').on(t.kind, t.subject),
    uniqueIndex('uq_side_effect_ledger_run_idempotency')
      .on(t.runId, t.idempotencyKey)
      .where(isNotNull(t.idempotencyKey)),
  ],
)

export type SideEffectLedgerEntryRow = typeof sideEffectLedgerEntries.$inferSelect
export type WorkflowMigrationRow = typeof workflowMigrations.$inferSelect
export type WorkloadIdentityEnvelopeRow = typeof workloadIdentityEnvelopes.$inferSelect
export type ServiceCatalogEntryRow = typeof serviceCatalogEntries.$inferSelect
export type ServiceCatalogBindingRow = typeof serviceCatalogBindings.$inferSelect

/** RunUsage —— 一次 run 累计的 token 用量。所有字段 0+ 整数；不返回的字段 0 不是 null（聚合好处理）。 */
export interface RunUsage {
  inputTokens: number
  outputTokens: number
  /** Anthropic prompt caching: 写入缓存的 tokens（贵） */
  cacheCreationTokens: number
  /** Anthropic prompt caching: 命中缓存的 tokens（便宜）；DeepSeek 的 prompt_cache_hit_tokens 也映射到这里 */
  cacheReadTokens: number
  /** 用于上下文窗口仪表的最近一次「input prompt 长度」（不是累计），方便 UI 显示 ctx X/200k */
  lastInputTokens?: number
  /** 实际使用的模型 id；不同 run 可能不同（agent 配置改过 / 第三方网关动态路由），用来归类 */
  model?: string
}

// ─── Conversation context summaries ────────────────────────────────────────
export const contextSummaries = sqliteTable(
  'conversation_context_summaries',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    summary: text('summary').notNull(),
    coveredUntilMessageId: text('covered_until_message_id').notNull(),
    coveredUntilCreatedAt: integer('covered_until_created_at').notNull(),
    sourceMessageCount: integer('source_message_count').notNull(),
    tokenEstimate: integer('token_estimate').notNull(),
    modelProvider: text('model_provider').$type<ModelProvider>(),
    modelId: text('model_id'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('idx_context_summaries_conv_created').on(t.conversationId, t.createdAt)],
)

// ─── AppSettings (全局 API key / endpoint) ──────────────────
/**
 * 全局应用设置。单行表（PK 固定 'singleton'），存用户在「设置」面板填写的
 * API key / base URL。优先级高于 process.env，让用户不必编辑 .env.local。
 *
 * 桌面版 Electron 模式下也是这张表（不引入 keychain / safeStorage 等额外存储）。
 */
export const appSettings = sqliteTable('app_settings', {
  id: text('id').primaryKey(),                      // 永远 = 'singleton'
  anthropicApiKey: text('anthropic_api_key'),       // ANTHROPIC_API_KEY 等价
  anthropicBaseUrl: text('anthropic_base_url'),     // 第三方网关（anyrouter 等）；非空时 anthropicApiKey 作 AUTH_TOKEN
  openaiApiKey: text('openai_api_key'),
  deepseekApiKey: text('deepseek_api_key'),
  arkApiKey: text('ark_api_key'),
  companionMode: text('companion_mode', { enum: ['off', 'lan', 'tailnet'] }).notNull().default('off'),
  mobileDeviceToken: text('mobile_device_token'),
  deploymentPublishEnabled: integer('deployment_publish_enabled', { mode: 'boolean' })
    .notNull()
    .default(false),
  deploymentPublishDir: text('deployment_publish_dir'),
  deploymentPublicBaseUrl: text('deployment_public_base_url'),
  updatedAt: integer('updated_at').notNull(),
})

export type AppSettingsRow = typeof appSettings.$inferSelect
export type AppSettingsInsert = typeof appSettings.$inferInsert

// ─── API Rate Limits ────────────────────────────────────────
export const apiRateLimits = sqliteTable(
  'api_rate_limits',
  {
    id: text('id').primaryKey(),
    bucket: text('bucket').notNull(),
    clientKey: text('client_key').notNull(),
    windowStartedAt: integer('window_started_at').notNull(),
    windowExpiresAt: integer('window_expires_at').notNull(),
    requestCount: integer('request_count').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_api_rate_limits_bucket_client_window').on(t.bucket, t.clientKey, t.windowStartedAt),
    index('idx_api_rate_limits_expires').on(t.windowExpiresAt),
  ],
)

export type ApiRateLimitRow = typeof apiRateLimits.$inferSelect
export type ApiRateLimitInsert = typeof apiRateLimits.$inferInsert

// ─── Agent Skills (Phase 1: Skill system) ───────────────────
export const agentSkills = sqliteTable(
  'agent_skills',
  {
    id: text('id').primaryKey(),
    agentId: text('agent_id').references(() => agents.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull(),
    content: text('content').notNull(),
    triggerKeywords: text('trigger_keywords', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    tags: text('tags', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    useCount: integer('use_count').notNull().default(0),
    successRate: real('success_rate').notNull().default(0),
    lastUsedAt: integer('last_used_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_agent_skills_agent').on(t.agentId),
    index('idx_agent_skills_name').on(t.name),
  ],
)

// ─── PAAC Projects ───────────────────────────────────────────
export const projects = sqliteTable(
  'projects',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    goal: text('goal').notNull(),
    status: text('status', {
      enum: [
        'DRAFT',
        'DISCOVERY',
        'PLANNING',
        'EXECUTING',
        'VERIFYING',
        'AWAITING_APPROVAL',
        'DEPLOYING',
        'COMPLETED',
        'PAUSED',
        'FAILED',
        'TERMINATED',
      ],
    }).notNull(),
    statusReason: text('status_reason'),
    primaryConversationId: text('primary_conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    workspaceId: text('workspace_id'),
    ownerId: text('owner_id').notNull().default('local-user'),
    autonomyLevel: integer('autonomy_level').notNull().default(1),
    budgetTokens: integer('budget_tokens'),
    budgetCostMicros: integer('budget_cost_micros'),
    spentTokens: integer('spent_tokens').notNull().default(0),
    spentCostMicros: integer('spent_cost_micros').notNull().default(0),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_projects_status_updated').on(t.status, t.updatedAt),
    index('idx_projects_owner_updated').on(t.ownerId, t.updatedAt),
  ],
)

// ─── PAAC Team Charters ──────────────────────────────────────
export interface TeamCapabilityCoverage {
  capability: string
  required: boolean
  ownerAgentId?: string | null
  notes?: string | null
}

export const teamCharters = sqliteTable(
  'team_charters',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    teamName: text('team_name').notNull(),
    mission: text('mission').notNull(),
    outcomeContract: text('outcome_contract').notNull(),
    ownerId: text('owner_id').notNull(),
    authoritySummary: text('authority_summary').notNull(),
    capabilityCoverage: text('capability_coverage', { mode: 'json' })
      .$type<TeamCapabilityCoverage[]>()
      .notNull()
      .default(sql`'[]'`),
    exitCriteria: text('exit_criteria', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    readinessStatus: text('readiness_status', { enum: ['BLOCKED', 'READY'] }).notNull(),
    readinessReason: text('readiness_reason'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_team_charters_project').on(t.projectId),
    index('idx_team_charters_readiness').on(t.readinessStatus, t.updatedAt),
  ],
)

// ─── PAAC Project Tasks ──────────────────────────────────────
export const projectTasks = sqliteTable(
  'project_tasks',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    status: text('status', {
      enum: ['READY', 'WAITING_DEPENDENCY', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'],
    }).notNull(),
    kind: text('kind').notNull().default('implementation'),
    assigneeAgentId: text('assignee_agent_id').references(() => agents.id),
    leaseOwner: text('lease_owner'),
    leaseExpiresAt: integer('lease_expires_at'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    completedAt: integer('completed_at'),
  },
  (t) => [
    index('idx_project_tasks_project_status').on(t.projectId, t.status, t.updatedAt),
    index('idx_project_tasks_lease').on(t.status, t.leaseExpiresAt),
  ],
)

export const projectTaskDependencies = sqliteTable(
  'project_task_dependencies',
  {
    taskId: text('task_id')
      .notNull()
      .references(() => projectTasks.id, { onDelete: 'cascade' }),
    dependsOnTaskId: text('depends_on_task_id')
      .notNull()
      .references(() => projectTasks.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_project_task_dependencies').on(t.taskId, t.dependsOnTaskId),
    index('idx_project_task_dependencies_depends_on').on(t.dependsOnTaskId),
  ],
)

// ─── PAAC Work Intake ───────────────────────────────────────
export const workIntakeItems = sqliteTable(
  'work_intake_items',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    sourceType: text('source_type', { enum: ['idea', 'user', 'issue', 'ops', 'approval'] }).notNull().default('idea'),
    priority: text('priority', { enum: ['P0', 'P1', 'P2', 'P3'] }).notNull().default('P2'),
    cadence: text('cadence', { enum: ['ad-hoc', 'daily', 'weekly', 'sprint'] }).notNull().default('ad-hoc'),
    status: text('status', { enum: ['NEW', 'ACCEPTED', 'DEFERRED', 'CONVERTED'] }).notNull().default('NEW'),
    ownerId: text('owner_id').notNull().default('local-user'),
    notes: text('notes'),
    linkedTaskId: text('linked_task_id').references(() => projectTasks.id, { onDelete: 'set null' }),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_work_intake_project_status_priority').on(t.projectId, t.status, t.priority, t.createdAt),
    index('idx_work_intake_project_cadence').on(t.projectId, t.cadence, t.createdAt),
  ],
)

// ─── PAAC Staffing / Handover ───────────────────────────────
export const staffingAssignments = sqliteTable(
  'staffing_assignments',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    roleName: text('role_name').notNull(),
    assigneeId: text('assignee_id').notNull(),
    backupAssigneeId: text('backup_assignee_id'),
    capacityPercent: integer('capacity_percent').notNull().default(100),
    handoverSummary: text('handover_summary'),
    dependencyTeam: text('dependency_team'),
    dependencyContract: text('dependency_contract'),
    status: text('status', { enum: ['OPEN', 'STAFFED', 'HANDED_OFF'] }).notNull().default('OPEN'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_staffing_assignments_project_status').on(t.projectId, t.status, t.createdAt),
    index('idx_staffing_assignments_project_role').on(t.projectId, t.roleName),
  ],
)

// ─── PAAC Project Events And Approvals ───────────────────────
export const projectEvents = sqliteTable(
  'project_events',
  {
    eventOrdinal: integer('event_ordinal').primaryKey({ autoIncrement: true }),
    id: text('id').notNull().unique(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    taskId: text('task_id').references(() => projectTasks.id, { onDelete: 'set null' }),
    type: text('type').notNull(),
    actorType: text('actor_type', { enum: ['system', 'user', 'agent', 'tool'] }).notNull(),
    actorId: text('actor_id'),
    idempotencyKey: text('idempotency_key'),
    payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_project_events_project_ordinal').on(t.projectId, t.eventOrdinal),
    uniqueIndex('uq_project_events_idempotency')
      .on(t.projectId, t.idempotencyKey)
      .where(isNotNull(t.idempotencyKey)),
  ],
)

export const projectEventOutbox = sqliteTable(
  'project_event_outbox',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    eventId: text('event_id')
      .notNull()
      .references(() => projectEvents.id, { onDelete: 'cascade' })
      .unique(),
    eventOrdinal: integer('event_ordinal').notNull(),
    consumerKey: text('consumer_key').notNull().default('project_replay'),
    status: text('status', { enum: ['pending', 'dispatched', 'failed'] }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    availableAt: integer('available_at').notNull(),
    payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    lastError: text('last_error'),
    createdAt: integer('created_at').notNull(),
    dispatchedAt: integer('dispatched_at'),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_project_event_outbox_project_status').on(t.projectId, t.status, t.availableAt),
    index('idx_project_event_outbox_project_ordinal').on(t.projectId, t.eventOrdinal),
  ],
)

export const projectApprovals = sqliteTable(
  'project_approvals',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    taskId: text('task_id').references(() => projectTasks.id, { onDelete: 'set null' }),
    status: text('status', { enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] }).notNull(),
    riskLevel: text('risk_level', { enum: ['low', 'medium', 'high'] }).notNull(),
    request: text('request', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    resolvedBy: text('resolved_by'),
    decisionReason: text('decision_reason'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [index('idx_project_approvals_project_status').on(t.projectId, t.status, t.createdAt)],
)

// ─── PAAC Decision Ledger ───────────────────────────────────
export const decisionLedgerEntries = sqliteTable(
  'decision_ledger_entries',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    category: text('category', {
      enum: ['scope', 'release', 'staffing', 'risk', 'escalation', 'architecture', 'ops'],
    }).notNull(),
    authorityBoundary: text('authority_boundary').notNull(),
    ownerId: text('owner_id').notNull(),
    riskLevel: text('risk_level', { enum: ['low', 'medium', 'high'] }).notNull(),
    evidence: text('evidence', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    rollbackPlan: text('rollback_plan').notNull(),
    escalationTier: integer('escalation_tier').notNull().default(1),
    decisionStatus: text('decision_status', { enum: ['PROPOSED', 'APPROVED', 'DELEGATED', 'ESCALATED'] })
      .notNull()
      .default('PROPOSED'),
    decisionReason: text('decision_reason'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_decision_ledger_project_created').on(t.projectId, t.createdAt),
    index('idx_decision_ledger_project_risk').on(t.projectId, t.riskLevel, t.escalationTier),
  ],
)

// ─── PAAC Service Catalog / Cross-team Contracts ───────────
export const serviceCatalogEntries = sqliteTable(
  'service_catalog_entries',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    serviceName: text('service_name').notNull(),
    owningTeam: text('owning_team').notNull(),
    contractVersion: text('contract_version').notNull(),
    compatibilityWindow: text('compatibility_window').notNull(),
    sloMs: integer('slo_ms').notNull(),
    availabilityTargetBps: integer('availability_target_bps').notNull(),
    contractSummary: text('contract_summary').notNull(),
    consumerTeams: text('consumer_teams', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    status: text('status', { enum: ['active', 'deprecated', 'blocked'] }).notNull().default('active'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_service_catalog_project_service').on(t.projectId, t.serviceName),
    index('idx_service_catalog_project_status').on(t.projectId, t.status, t.updatedAt),
    index('idx_service_catalog_project_contract').on(t.projectId, t.contractVersion, t.compatibilityWindow),
  ],
)

export const serviceCatalogBindings = sqliteTable(
  'service_catalog_bindings',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    providerServiceId: text('provider_service_id')
      .notNull()
      .references(() => serviceCatalogEntries.id, { onDelete: 'cascade' }),
    consumerProjectId: text('consumer_project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    consumerTeam: text('consumer_team').notNull(),
    requiredVersion: text('required_version').notNull(),
    requiredCompatibilityWindow: text('required_compatibility_window').notNull(),
    bindingStatus: text('binding_status', { enum: ['requested', 'approved', 'blocked', 'retired'] })
      .notNull()
      .default('requested'),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_service_catalog_binding').on(t.projectId, t.providerServiceId, t.consumerProjectId),
    index('idx_service_catalog_binding_project_status').on(t.projectId, t.bindingStatus, t.updatedAt),
    index('idx_service_catalog_binding_provider_consumer').on(t.providerServiceId, t.consumerProjectId),
  ],
)

// ─── PAAC Goal / Intent Ledger ─────────────────────────────
export const goalIntents = sqliteTable(
  'goal_intents',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    parentGoalId: text('parent_goal_id'),
    rewriteOfGoalId: text('rewrite_of_goal_id'),
    title: text('title').notNull(),
    description: text('description').notNull(),
    kind: text('kind', { enum: ['objective', 'constraint', 'milestone', 'policy', 'hypothesis'] })
      .notNull()
      .default('objective'),
    status: text('status', { enum: ['active', 'superseded', 'completed', 'blocked', 'cancelled'] })
      .notNull()
      .default('active'),
    expectedProjectStatus: text('expected_project_status'),
    expectedSignals: text('expected_signals', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    evidence: text('evidence', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    supersededAt: integer('superseded_at'),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [
    index('idx_goal_intents_project_status').on(t.projectId, t.status, t.updatedAt),
    index('idx_goal_intents_project_created').on(t.projectId, t.createdAt),
    uniqueIndex('uq_goal_intents_rewrite_of').on(t.rewriteOfGoalId).where(isNotNull(t.rewriteOfGoalId)),
  ],
)

export const goalLinks = sqliteTable(
  'goal_links',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    fromGoalId: text('from_goal_id')
      .notNull()
      .references(() => goalIntents.id, { onDelete: 'cascade' }),
    toGoalId: text('to_goal_id')
      .notNull()
      .references(() => goalIntents.id, { onDelete: 'cascade' }),
    relation: text('relation', { enum: ['depends_on', 'blocks', 'refines', 'supersedes'] }).notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_goal_links_relation').on(t.fromGoalId, t.toGoalId, t.relation),
    index('idx_goal_links_project').on(t.projectId, t.createdAt),
  ],
)

export const goalDriftEvents = sqliteTable(
  'goal_drift_events',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    goalId: text('goal_id').references(() => goalIntents.id, { onDelete: 'set null' }),
    driftType: text('drift_type', {
      enum: ['status_mismatch', 'goal_change', 'scope_shift', 'missing_evidence', 'manual_rewrite'],
    }).notNull(),
    severity: text('severity', { enum: ['low', 'medium', 'high'] }).notNull().default('low'),
    status: text('status', { enum: ['open', 'acknowledged', 'resolved'] }).notNull().default('open'),
    observedProjectStatus: text('observed_project_status'),
    expectedProjectStatus: text('expected_project_status'),
    observed: text('observed', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    expected: text('expected', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    reason: text('reason').notNull(),
    suggestedRewrite: text('suggested_rewrite'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [
    index('idx_goal_drift_project_status').on(t.projectId, t.status, t.createdAt),
    index('idx_goal_drift_goal').on(t.goalId, t.createdAt),
  ],
)

// ─── PAAC Canonical World State ─────────────────────────────
export const worldStateItems = sqliteTable(
  'world_state_items',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    subjectType: text('subject_type').notNull(),
    subjectKey: text('subject_key').notNull(),
    desiredState: text('desired_state', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    observedState: text('observed_state', { mode: 'json' }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    reconciliationState: text('reconciliation_state', { enum: ['desired', 'observed', 'drifted'] })
      .notNull()
      .default('desired'),
    driftReason: text('drift_reason'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    observedAt: integer('observed_at'),
    reconciledAt: integer('reconciled_at'),
  },
  (t) => [
    uniqueIndex('uq_world_state_items_subject').on(t.projectId, t.subjectType, t.subjectKey),
    index('idx_world_state_items_project_state').on(t.projectId, t.reconciliationState, t.updatedAt),
  ],
)

// ─── PAAC Workflow Ownership / Leader Election ─────────────
export const workflowOwnerships = sqliteTable(
  'workflow_ownerships',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    scopeType: text('scope_type', { enum: ['project', 'conversation', 'workflow'] }).notNull(),
    scopeKey: text('scope_key').notNull(),
    ownerId: text('owner_id').notNull(),
    ownerKind: text('owner_kind', { enum: ['workflow', 'run', 'agent', 'system'] }).notNull(),
    leaderState: text('leader_state', { enum: ['leader', 'contended', 'released'] }).notNull().default('leader'),
    epoch: integer('epoch').notNull().default(1),
    fencingToken: integer('fencing_token').notNull().default(1),
    leaseExpiresAt: integer('lease_expires_at'),
    heartbeatAt: integer('heartbeat_at'),
    lastClaimedAt: integer('last_claimed_at'),
    lastReleasedAt: integer('last_released_at'),
    releaseReason: text('release_reason'),
    contentionReason: text('contention_reason'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_workflow_ownership_scope').on(t.projectId, t.scopeType, t.scopeKey),
    index('idx_workflow_ownership_project_state').on(t.projectId, t.leaderState, t.updatedAt),
    index('idx_workflow_ownership_lease').on(t.leaseExpiresAt),
    index('idx_workflow_ownership_owner').on(t.ownerId, t.epoch),
  ],
)

export const workflowOwnershipEvents = sqliteTable(
  'workflow_ownership_events',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    ownershipId: text('ownership_id').references(() => workflowOwnerships.id, { onDelete: 'set null' }),
    scopeType: text('scope_type', { enum: ['project', 'conversation', 'workflow'] }).notNull(),
    scopeKey: text('scope_key').notNull(),
    eventType: text('event_type', {
      enum: ['claimed', 'renewed', 'released', 'contended', 'fenced', 'expired'],
    }).notNull(),
    ownerId: text('owner_id').notNull(),
    ownerKind: text('owner_kind', { enum: ['workflow', 'run', 'agent', 'system'] }).notNull(),
    epoch: integer('epoch').notNull(),
    fencingToken: integer('fencing_token').notNull(),
    leaseExpiresAt: integer('lease_expires_at'),
    reason: text('reason'),
    details: text('details', { mode: 'json' }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_workflow_ownership_events_project_created').on(t.projectId, t.createdAt),
    index('idx_workflow_ownership_events_scope').on(t.projectId, t.scopeType, t.scopeKey, t.createdAt),
  ],
)

// ─── PAAC Global Admission / Fair Scheduling ───────────────
export const globalAdmissionRequests = sqliteTable(
  'global_admission_requests',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    scopeType: text('scope_type', { enum: ['project', 'conversation', 'workflow', 'task', 'agent'] }).notNull(),
    scopeKey: text('scope_key').notNull(),
    resourceClass: text('resource_class').notNull().default('global'),
    priority: text('priority', { enum: ['P0', 'P1', 'P2', 'P3'] }).notNull().default('P2'),
    requestedUnits: integer('requested_units').notNull().default(1),
    status: text('status', { enum: ['queued', 'admitted', 'released', 'denied'] }).notNull().default('queued'),
    requesterId: text('requester_id').notNull(),
    queueOrder: integer('queue_order').notNull().default(0),
    leaseExpiresAt: integer('lease_expires_at'),
    admittedAt: integer('admitted_at'),
    releasedAt: integer('released_at'),
    decisionReason: text('decision_reason'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_global_admission_resource_status').on(t.resourceClass, t.status, t.priority, t.createdAt),
    index('idx_global_admission_project_status').on(t.projectId, t.status, t.priority, t.createdAt),
    index('idx_global_admission_lease').on(t.leaseExpiresAt),
  ],
)

// ─── PAAC Shared Resource Arbitration ───────────────────────
export const sharedResourceReservations = sqliteTable(
  'shared_resource_reservations',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    scopeType: text('scope_type', { enum: ['project', 'conversation', 'workflow', 'task', 'agent'] }).notNull(),
    scopeKey: text('scope_key').notNull(),
    resourceType: text('resource_type', {
      enum: ['worktree', 'db_migration', 'browser_session', 'cloud_resource', 'api_quota'],
    }).notNull(),
    resourceKey: text('resource_key').notNull(),
    ownerId: text('owner_id').notNull(),
    budgetUnits: integer('budget_units').notNull().default(1),
    status: text('status', { enum: ['queued', 'admitted', 'released', 'denied'] }).notNull().default('queued'),
    queueOrder: integer('queue_order').notNull().default(0),
    leaseExpiresAt: integer('lease_expires_at'),
    admittedAt: integer('admitted_at'),
    releasedAt: integer('released_at'),
    decisionReason: text('decision_reason'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_shared_resource_reservation_scope').on(t.projectId, t.scopeType, t.scopeKey),
    index('idx_shared_resource_reservation_type_status').on(t.resourceType, t.status, t.createdAt),
    index('idx_shared_resource_reservation_lease').on(t.leaseExpiresAt),
    index('idx_shared_resource_reservation_project').on(t.projectId, t.resourceType, t.status),
  ],
)

export const sharedResourceArbitrationEvents = sqliteTable(
  'shared_resource_arbitration_events',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    reservationId: text('reservation_id')
      .references(() => sharedResourceReservations.id, { onDelete: 'set null' }),
    scopeType: text('scope_type', { enum: ['project', 'conversation', 'workflow', 'task', 'agent'] }).notNull(),
    scopeKey: text('scope_key').notNull(),
    resourceType: text('resource_type', {
      enum: ['worktree', 'db_migration', 'browser_session', 'cloud_resource', 'api_quota'],
    }).notNull(),
    resourceKey: text('resource_key').notNull(),
    eventType: text('event_type', { enum: ['requested', 'admitted', 'released', 'denied', 'renewed'] }).notNull(),
    ownerId: text('owner_id').notNull(),
    budgetUnits: integer('budget_units').notNull().default(1),
    leaseExpiresAt: integer('lease_expires_at'),
    reason: text('reason'),
    details: text('details', { mode: 'json' }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_shared_resource_arbitration_events_project_created').on(t.projectId, t.createdAt),
    index('idx_shared_resource_arbitration_events_resource').on(t.resourceType, t.resourceKey, t.createdAt),
  ],
)

// ─── PAAC Epistemic Ledger / Unknown Registry ───────────────
export const epistemicLedgerEntries = sqliteTable(
  'epistemic_ledger_entries',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    subjectType: text('subject_type').notNull(),
    subjectKey: text('subject_key').notNull(),
    statement: text('statement').notNull(),
    kind: text('kind', { enum: ['fact', 'assumption', 'unknown', 'hypothesis'] }).notNull().default('unknown'),
    status: text('status', { enum: ['open', 'resolved', 'rejected'] }).notNull().default('open'),
    confidence: integer('confidence').notNull().default(50),
    calibrationState: text('calibration_state', {
      enum: ['uncalibrated', 'calibrated', 'overconfident', 'underconfident'],
    })
      .notNull()
      .default('uncalibrated'),
    evidence: text('evidence', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    rationale: text('rationale'),
    unknownReason: text('unknown_reason'),
    observedOutcome: text('observed_outcome', {
      enum: ['confirmed', 'disconfirmed', 'mixed', 'unknown'],
    }).notNull().default('unknown'),
    calibrationDelta: integer('calibration_delta'),
    calibratedAt: integer('calibrated_at'),
    resolvedAt: integer('resolved_at'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_epistemic_ledger_subject_statement').on(t.projectId, t.subjectType, t.subjectKey, t.statement),
    index('idx_epistemic_ledger_project_status').on(t.projectId, t.status, t.kind, t.updatedAt),
    index('idx_epistemic_ledger_calibration').on(t.projectId, t.calibrationState, t.confidence),
  ],
)

export const epistemicCalibrationEvents = sqliteTable(
  'epistemic_calibration_events',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    entryId: text('entry_id')
      .notNull()
      .references(() => epistemicLedgerEntries.id, { onDelete: 'cascade' }),
    outcome: text('outcome', { enum: ['confirmed', 'disconfirmed', 'mixed'] }).notNull(),
    expectedConfidence: integer('expected_confidence').notNull(),
    observedConfidence: integer('observed_confidence').notNull(),
    delta: integer('delta').notNull(),
    calibrationState: text('calibration_state', {
      enum: ['calibrated', 'overconfident', 'underconfident'],
    }).notNull(),
    evidence: text('evidence', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    notes: text('notes'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_epistemic_calibration_project_created').on(t.projectId, t.createdAt),
    index('idx_epistemic_calibration_entry').on(t.entryId, t.createdAt),
  ],
)

// ─── Workload Identity Envelopes ────────────────────────────
export const workloadIdentityEnvelopes = sqliteTable(
  'workload_identity_envelopes',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull(),
    audience: text('audience').notNull(),
    scope: text('scope', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    claims: text('claims', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    signature: text('signature').notNull(),
    keyId: text('key_id').notNull(),
    issuedAt: integer('issued_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
    consumedAt: integer('consumed_at'),
    revokedAt: integer('revoked_at'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_workload_identity_envelopes_project_jti').on(t.projectId, t.id),
    index('idx_workload_identity_envelopes_project_expires').on(t.projectId, t.expiresAt),
    index('idx_workload_identity_envelopes_project_consumed').on(t.projectId, t.consumedAt, t.expiresAt),
    index('idx_workload_identity_envelopes_audience').on(t.audience, t.expiresAt),
  ],
)

// ─── Project Memory (Phase 1: Cross-session memory) ─────────
export const projectMemories = sqliteTable(
  'project_memories',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    type: text('type', { enum: ['fact', 'decision', 'lesson', 'convention'] }).notNull(),
    content: text('content').notNull(),
    source: text('source', { enum: ['agent', 'user', 'retro'] }).notNull(),
    sourceSessionId: text('source_session_id'),
    relevanceScore: integer('relevance_score').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('idx_project_memories_project').on(t.projectId, t.type)],
)

// ─── Project Memory Governance ───────────────────────────────
export const projectMemoryGovernance = sqliteTable(
  'project_memory_governance',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    memoryId: text('memory_id')
      .notNull()
      .references(() => projectMemories.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['ACTIVE', 'REVOKED', 'EXPIRED'] }).notNull().default('ACTIVE'),
    reason: text('reason'),
    revokedBy: text('revoked_by'),
    expiresAt: integer('expires_at'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_project_memory_governance_project_memory').on(t.projectId, t.memoryId),
    index('idx_project_memory_governance_project_status').on(t.projectId, t.status, t.updatedAt),
  ],
)

// ─── Session Retros (Phase 1: Conversation retrospectives) ───
export const sessionRetros = sqliteTable(
  'session_retros',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    projectId: text('project_id').notNull(),
    summary: text('summary').notNull().default(''),
    keyDecisions: text('key_decisions', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    artifactIds: text('artifact_ids', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    pitfalls: text('pitfalls', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    lessonsLearned: text('lessons_learned', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    agentPerformance: text('agent_performance', { mode: 'json' })
      .$type<Record<string, number>>()
      .notNull()
      .default(sql`'{}'`),
    createdAt: integer('created_at').notNull(),
    modelUsed: text('model_used'),
    tokenUsage: integer('token_usage'),
  },
  (t) => [index('idx_session_retros_project').on(t.projectId, t.createdAt)],
)

// ─── 类型导出（推断行类型）─────────────────────────────────
export type AgentRow = typeof agents.$inferSelect
export type AgentInsert = typeof agents.$inferInsert
export type AgentLifecycleSubjectRow = typeof agentLifecycleSubjects.$inferSelect
export type AgentLifecycleSubjectInsert = typeof agentLifecycleSubjects.$inferInsert
export type AgentLifecycleEventRow = typeof agentLifecycleEvents.$inferSelect
export type AgentLifecycleEventInsert = typeof agentLifecycleEvents.$inferInsert

export type ConversationRow = typeof conversations.$inferSelect
export type ConversationInsert = typeof conversations.$inferInsert

export type ProjectRow = typeof projects.$inferSelect
export type ProjectInsert = typeof projects.$inferInsert
export type TeamCharterRow = typeof teamCharters.$inferSelect
export type TeamCharterInsert = typeof teamCharters.$inferInsert
export type ProjectTaskRow = typeof projectTasks.$inferSelect
export type ProjectTaskInsert = typeof projectTasks.$inferInsert
export type ProjectTaskDependencyRow = typeof projectTaskDependencies.$inferSelect
export type ProjectTaskDependencyInsert = typeof projectTaskDependencies.$inferInsert
export type WorkIntakeItemRow = typeof workIntakeItems.$inferSelect
export type WorkIntakeItemInsert = typeof workIntakeItems.$inferInsert
export type StaffingAssignmentRow = typeof staffingAssignments.$inferSelect
export type StaffingAssignmentInsert = typeof staffingAssignments.$inferInsert
export type ProjectEventRow = typeof projectEvents.$inferSelect
export type ProjectEventInsert = typeof projectEvents.$inferInsert
export type ProjectEventOutboxRow = typeof projectEventOutbox.$inferSelect
export type ProjectEventOutboxInsert = typeof projectEventOutbox.$inferInsert
export type ProjectApprovalRow = typeof projectApprovals.$inferSelect
export type ProjectApprovalInsert = typeof projectApprovals.$inferInsert
export type DecisionLedgerEntryRow = typeof decisionLedgerEntries.$inferSelect
export type DecisionLedgerEntryInsert = typeof decisionLedgerEntries.$inferInsert
export type GoalIntentRow = typeof goalIntents.$inferSelect
export type GoalIntentInsert = typeof goalIntents.$inferInsert
export type GoalLinkRow = typeof goalLinks.$inferSelect
export type GoalLinkInsert = typeof goalLinks.$inferInsert
export type GoalDriftEventRow = typeof goalDriftEvents.$inferSelect
export type GoalDriftEventInsert = typeof goalDriftEvents.$inferInsert
export type WorldStateItemRow = typeof worldStateItems.$inferSelect
export type WorldStateItemInsert = typeof worldStateItems.$inferInsert
export type WorkflowOwnershipRow = typeof workflowOwnerships.$inferSelect
export type WorkflowOwnershipInsert = typeof workflowOwnerships.$inferInsert
export type WorkflowOwnershipEventRow = typeof workflowOwnershipEvents.$inferSelect
export type WorkflowOwnershipEventInsert = typeof workflowOwnershipEvents.$inferInsert
export type GlobalAdmissionRequestRow = typeof globalAdmissionRequests.$inferSelect
export type GlobalAdmissionRequestInsert = typeof globalAdmissionRequests.$inferInsert
export type SharedResourceReservationRow = typeof sharedResourceReservations.$inferSelect
export type SharedResourceReservationInsert = typeof sharedResourceReservations.$inferInsert
export type SharedResourceArbitrationEventRow = typeof sharedResourceArbitrationEvents.$inferSelect
export type SharedResourceArbitrationEventInsert = typeof sharedResourceArbitrationEvents.$inferInsert
export type EpistemicLedgerEntryRow = typeof epistemicLedgerEntries.$inferSelect
export type EpistemicLedgerEntryInsert = typeof epistemicLedgerEntries.$inferInsert
export type EpistemicCalibrationEventRow = typeof epistemicCalibrationEvents.$inferSelect
export type EpistemicCalibrationEventInsert = typeof epistemicCalibrationEvents.$inferInsert

/**
 * Conversation 行 + 关联 workspace 的 mode / boundPath（前端需要在多处显示
 * 「本地工作目录」标识，每次 lazy fetch workspace 太啰嗦，listConversations
 * 一次 JOIN 出来）。
 */
export interface ConversationWithMeta extends ConversationRow {
  workspaceMode: 'sandbox' | 'local'
  workspaceBoundPath: string | null
}

export type MessageRow = typeof messages.$inferSelect
export type MessageInsert = typeof messages.$inferInsert

export type ArtifactRow = typeof artifacts.$inferSelect
export type ArtifactInsert = typeof artifacts.$inferInsert

export type WorkspaceRow = typeof workspaces.$inferSelect
export type WorkspaceInsert = typeof workspaces.$inferInsert
export type WorkerNodeRow = typeof workerNodes.$inferSelect
export type WorkerNodeInsert = typeof workerNodes.$inferInsert

export type AttachmentRow = typeof attachments.$inferSelect
export type AttachmentInsert = typeof attachments.$inferInsert

export type AgentRunRow = typeof agentRuns.$inferSelect
export type AgentRunInsert = typeof agentRuns.$inferInsert
export type DurableWorkflowInstanceRow = typeof durableWorkflowInstances.$inferSelect
export type DurableWorkflowInstanceInsert = typeof durableWorkflowInstances.$inferInsert

export type DispatchTaskRow = typeof dispatchTasks.$inferSelect
export type DispatchTaskInsert = typeof dispatchTasks.$inferInsert

export type TaskEventRow = typeof taskEvents.$inferSelect
export type TaskEventInsert = typeof taskEvents.$inferInsert

export type PendingHandoffRow = typeof pendingHandoffs.$inferSelect
export type PendingHandoffInsert = typeof pendingHandoffs.$inferInsert

export type ContextSummaryRow = typeof contextSummaries.$inferSelect
export type ContextSummaryInsert = typeof contextSummaries.$inferInsert

export type McpServerRow = typeof mcpServers.$inferSelect
export type McpServerInsert = typeof mcpServers.$inferInsert

export type AgentSkillRow = typeof agentSkills.$inferSelect
export type AgentSkillInsert = typeof agentSkills.$inferInsert

export type ProjectMemoryRow = typeof projectMemories.$inferSelect
export type ProjectMemoryInsert = typeof projectMemories.$inferInsert
export type ProjectMemoryGovernanceRow = typeof projectMemoryGovernance.$inferSelect
export type ProjectMemoryGovernanceInsert = typeof projectMemoryGovernance.$inferInsert

export type SessionRetroRow = typeof sessionRetros.$inferSelect
export type SessionRetroInsert = typeof sessionRetros.$inferInsert

// ─── Cron Jobs ────────────────────────────────────────────────
export const cronJobs = sqliteTable('cron_jobs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  schedule: text('schedule').notNull(),
  prompt: text('prompt').notNull(),
  skillIds: text('skill_ids', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  agentId: text('agent_id')
    .notNull()
    .references(() => agents.id),
  conversationId: text('conversation_id')
    .notNull()
    .references(() => conversations.id),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  lastRunAt: integer('last_run_at'),
  lastRunStatus: text('last_run_status', { enum: ['success', 'failed'] }),
  nextRunAt: integer('next_run_at').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

// ─── Webhook Subscriptions ────────────────────────────────────
export const webhookSubscriptions = sqliteTable('webhook_subscriptions', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  path: text('path').notNull().unique(),
  secret: text('secret').notNull(),
  prompt: text('prompt').notNull(),
  skillIds: text('skill_ids', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  agentId: text('agent_id')
    .notNull()
    .references(() => agents.id),
  conversationId: text('conversation_id')
    .notNull()
    .references(() => conversations.id),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull(),
})

// ─── Webhook Events ───────────────────────────────────────────
export const webhookEvents = sqliteTable('webhook_events', {
  id: text('id').primaryKey(),
  subscriptionId: text('subscription_id')
    .notNull()
    .references(() => webhookSubscriptions.id),
  payload: text('payload').notNull(),
  status: text('status', { enum: ['received', 'processing', 'completed', 'failed'] })
    .notNull()
    .default('received'),
  runId: text('run_id'),
  createdAt: integer('created_at').notNull(),
})

// ─── Review Cycles ─────────────────────────────────────────
export const reviewCycles = sqliteTable('review_cycles', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  reviewerAgentId: text('reviewer_agent_id').references(() => agents.id),
  revieweeAgentId: text('reviewee_agent_id')
    .notNull()
    .references(() => agents.id),
  trigger: text('trigger', { enum: ['auto', 'manual'] }).notNull(),
  status: text('status', { enum: ['pending', 'in_progress', 'completed', 'rejected'] }).notNull(),
  reviewPrompt: text('review_prompt'),
  feedback: text('feedback'),
  strengths: text('strengths', { mode: 'json' }).$type<string[]>(),
  improvements: text('improvements', { mode: 'json' }).$type<string[]>(),
  createdAt: integer('created_at').notNull(),
  completedAt: integer('completed_at'),
})

// ─── Cron/Webhook 类型导出 ────────────────────────────────────
export type CronJobRow = typeof cronJobs.$inferSelect
export type CronJobInsert = typeof cronJobs.$inferInsert

export type WebhookSubscriptionRow = typeof webhookSubscriptions.$inferSelect
export type WebhookSubscriptionInsert = typeof webhookSubscriptions.$inferInsert

// ─── Profiles (Phase 4: Multi-Profile) ─────────────────────────
export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull().default(''),
  config: text('config', { mode: 'json' })
    .$type<{
      defaultModel?: string
      defaultProvider?: string
      defaultAgentId?: string
      theme?: 'light' | 'dark' | 'system'
      locale?: string
    }>()
    .notNull()
    .default(sql`'{}'`),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
})

// ─── Notification Channels (Phase 5: Notifications) ────────────
export const notificationChannels = sqliteTable('notification_channels', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: ['webhook', 'email', 'feishu', 'telegram'] }).notNull(),
  config: text('config', { mode: 'json' })
    .$type<{
      url?: string
      secret?: string
      email?: string
      chat_id?: string
      token?: string
      enabledEvents?: string[]
    }>()
    .notNull()
    .default(sql`'{}'`),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull(),
})

// ─── Phase 4-5 类型导出 ────────────────────────────────────────
export type ProfileRow = typeof profiles.$inferSelect
export type ProfileInsert = typeof profiles.$inferInsert

export type NotificationChannelRow = typeof notificationChannels.$inferSelect
export type NotificationChannelInsert = typeof notificationChannels.$inferInsert

export type WebhookEventRow = typeof webhookEvents.$inferSelect
export type WebhookEventInsert = typeof webhookEvents.$inferInsert

export type ReviewCycleRow = typeof reviewCycles.$inferSelect
export type ReviewCycleInsert = typeof reviewCycles.$inferInsert
