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
import type { AgentConfigDraft } from '@/shared/agent-builder-config'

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

export const agentDraftReviews = sqliteTable(
  'agent_draft_reviews',
  {
    id: text('id').primaryKey(),
    source: text('source', { enum: ['user_create_agent'] }).notNull(),
    status: text('status', { enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED'] }).notNull(),
    riskLevel: text('risk_level', { enum: ['low', 'medium', 'high'] }).notNull(),
    requestedBy: text('requested_by').notNull(),
    reason: text('reason'),
    resolvedBy: text('resolved_by'),
    decisionReason: text('decision_reason'),
    executedAgentId: text('executed_agent_id').references(() => agents.id, { onDelete: 'set null' }),
    draft: text('draft', { mode: 'json' }).$type<AgentConfigDraft>().notNull(),
    fitScore: integer('fit_score').notNull(),
    fitBand: text('fit_band', { enum: ['blocked', 'review', 'ready'] }).notNull(),
    fitReasons: text('fit_reasons', { mode: 'json' }).$type<string[]>().notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [
    index('idx_agent_draft_reviews_status_created').on(t.status, t.createdAt),
    uniqueIndex('uq_agent_draft_reviews_idempotency').on(t.idempotencyKey),
  ],
)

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

    status: text('status', { enum: ['created', 'queued', 'running', 'waiting_approval', 'complete', 'failed', 'aborted', 'cancelled', 'finalized'] }).notNull(),
    error: text('error'),

    parentRunId: text('parent_run_id'),

    /** Token 使用量。run 完成时由 adapter 报告并由 AgentRunner 落库。null = 该 run 未上报（如 mock / 失败）。 */
    usage: text('usage', { mode: 'json' }).$type<RunUsage>(),

    startedAt: integer('started_at').notNull(),
    finishedAt: integer('finished_at'),
  },
  (t) => [index('idx_runs_parent').on(t.parentRunId)],
)

export const toolInvocations = sqliteTable(
  'tool_invocations',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    runId: text('run_id').notNull(),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id),
    toolName: text('tool_name').notNull(),
    status: text('status', { enum: ['running', 'complete', 'failed', 'aborted'] }).notNull(),
    riskLevel: text('risk_level', { enum: ['low', 'medium', 'high'] }).notNull(),
    approvalId: text('approval_id').references(() => projectApprovals.id, {
      onDelete: 'set null',
    }),
    input: text('input', { mode: 'json' }).$type<unknown>().notNull(),
    inputHash: text('input_hash').notNull(),
    receipt: text('receipt', { mode: 'json' }).$type<Record<string, unknown> | null>(),
    output: text('output', { mode: 'json' }).$type<unknown>(),
    outputHash: text('output_hash'),
    errorJson: text('error_json', { mode: 'json' }).$type<Record<string, unknown> | null>(),
    createdAt: integer('created_at').notNull(),
    startedAt: integer('started_at').notNull(),
    finishedAt: integer('finished_at'),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_tool_invocations_project_started').on(t.projectId, t.startedAt),
    index('idx_tool_invocations_conv_started').on(t.conversationId, t.startedAt),
    index('idx_tool_invocations_run_started').on(t.runId, t.startedAt),
    index('idx_tool_invocations_tool_started').on(t.toolName, t.startedAt),
    index('idx_tool_invocations_status_started').on(t.status, t.startedAt),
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
  designVariance: integer('design_variance').default(50),
  motionIntensity: integer('motion_intensity').default(50),
  visualDensity: integer('visual_density').default(50),
  updatedAt: integer('updated_at').notNull(),
})

export type AppSettingsRow = typeof appSettings.$inferSelect
export type AppSettingsInsert = typeof appSettings.$inferInsert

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

// ─── Skill Versions (Phase 1: versioned prompt evolution) ───
export const skillVersions = sqliteTable(
  'skill_versions',
  {
    id: text('id').primaryKey(),
    skillId: text('skill_id')
      .notNull()
      .references(() => agentSkills.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    promptContent: text('prompt_content').notNull(),
    diff: text('diff'),
    status: text('status', { enum: ['active', 'superseded', 'rolled_back'] })
      .$type<'active' | 'superseded' | 'rolled_back'>()
      .notNull(),
    createdAt: integer('created_at').notNull(),
    createdBy: text('created_by'),
    approvalId: text('approval_id'),
  },
  (t) => [
    index('idx_skill_versions_skill').on(t.skillId),
    uniqueIndex('uq_skill_versions_skill_version').on(t.skillId, t.version),
  ],
)

export type SkillVersionRow = typeof skillVersions.$inferSelect
export type SkillVersionInsert = typeof skillVersions.$inferInsert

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
      enum: ['DRAFT', 'READY', 'WAITING_DEPENDENCY', 'BLOCKED', 'RUNNING', 'REVIEW_REQUIRED', 'COMPLETED', 'FAILED', 'CANCELLED'],
    }).notNull(),
    kind: text('kind').notNull().default('implementation'),
    assigneeAgentId: text('assignee_agent_id').references(() => agents.id),
    role: text('role', { enum: ['pm', 'architect', 'developer', 'reviewer', 'qa'] }).notNull().default('developer'),
    acceptanceCriteria: text('acceptance_criteria').notNull().default('[]'),
    expectedArtifacts: text('expected_artifacts').notNull().default('[]'),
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
    status: text('status', { enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED'] }).notNull(),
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

export const projectCheckpoints = sqliteTable(
  'project_checkpoints',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    summary: text('summary'),
    snapshot: text('snapshot', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('idx_project_checkpoints_project_created').on(t.projectId, t.createdAt)],
)

export const projectRecoveryDecisions = sqliteTable(
  'project_recovery_decisions',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    checkpointId: text('checkpoint_id').references(() => projectCheckpoints.id, { onDelete: 'set null' }),
      action: text('action', {
        enum: ['create_checkpoint', 'release_expired_leases', 'requeue_failed_tasks', 'checkpoint_resume'],
      }).notNull(),
    status: text('status', { enum: ['applied', 'noop', 'failed'] }).notNull(),
    actorId: text('actor_id').notNull(),
    reason: text('reason'),
    payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_project_recovery_decisions_project_created').on(t.projectId, t.createdAt),
    index('idx_project_recovery_decisions_project_action').on(t.projectId, t.action, t.createdAt),
  ],
)

export const artifactProvenance = sqliteTable(
  'artifact_provenance',
  {
    id: text('id').primaryKey(),
    artifactId: text('artifact_id')
      .notNull()
      .references(() => artifacts.id, { onDelete: 'cascade' })
      .unique(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    sourceKind: text('source_kind', { enum: ['agent_tool', 'user_edit', 'system_generated'] }).notNull(),
    agentId: text('agent_id').references(() => agents.id),
    runId: text('run_id'),
    taskId: text('task_id').references(() => projectTasks.id, { onDelete: 'set null' }),
    toolInvocationId: text('tool_invocation_id').references(() => toolInvocations.id, {
      onDelete: 'set null',
    }),
    receipt: text('receipt', { mode: 'json' }).$type<Record<string, unknown> | null>(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_artifact_provenance_project_created').on(t.projectId, t.createdAt),
    index('idx_artifact_provenance_artifact').on(t.artifactId),
  ],
)

export const projectReleaseManifests = sqliteTable(
  'project_release_manifests',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    summary: text('summary'),
    snapshot: text('snapshot', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('idx_project_release_manifests_project_created').on(t.projectId, t.createdAt)],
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

// ─── Worker / Workspace ──────────────────────────────────────
export const workerNodes = sqliteTable('worker_nodes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', {
    enum: ['local', 'cloud_vm', 'team_machine', 'home_server'],
  })
    .$type<'local' | 'cloud_vm' | 'team_machine' | 'home_server'>()
    .notNull()
    .default('local'),
  status: text('status', {
    enum: ['online', 'busy', 'standby', 'offline', 'private'],
  })
    .$type<'online' | 'busy' | 'standby' | 'offline' | 'private'>()
    .notNull()
    .default('offline'),
  endpoint: text('endpoint'),
  cpuPercent: integer('cpu_percent'),
  memoryUsedMb: integer('memory_used_mb'),
  memoryTotalMb: integer('memory_total_mb'),
  capabilities: text('capabilities').notNull().default('[]'),
  currentTaskId: text('current_task_id'),
  lastHeartbeatAt: integer('last_heartbeat_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const workerLeases = sqliteTable('worker_leases', {
  id: text('id').primaryKey(),
  workerId: text('worker_id')
    .notNull()
    .references(() => workerNodes.id),
  taskId: text('task_id').notNull(),
  projectId: text('project_id').notNull(),
  status: text('status', {
    enum: ['active', 'released', 'expired', 'failed'],
  })
    .$type<'active' | 'released' | 'expired' | 'failed'>()
    .notNull()
    .default('active'),
  acquiredAt: integer('acquired_at').notNull(),
  expiresAt: integer('expires_at'),
  releasedAt: integer('released_at'),
  createdAt: integer('created_at').notNull(),
})

export const reviewResults = sqliteTable('review_results', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  taskId: text('task_id').notNull(),
  runId: text('run_id'),
  workspaceId: text('workspace_id'),
  branchName: text('branch_name'),
  commitSha: text('commit_sha'),
  changedFilesJson: text('changed_files_json').notNull().default('[]'),
  diffSummary: text('diff_summary'),
  testResultArtifactId: text('test_result_artifact_id'),
  riskNotes: text('risk_notes'),
  status: text('status', {
    enum: ['pending', 'approved', 'rejected', 'retry_requested', 'merged'],
  })
    .$type<'pending' | 'approved' | 'rejected' | 'retry_requested' | 'merged'>()
    .notNull()
    .default('pending'),
  createdAt: integer('created_at').notNull(),
  decidedAt: integer('decided_at'),
  decidedBy: text('decided_by'),
})

// ─── Traces ─────────────────────────────────────────────────
export const traces = sqliteTable(
  'traces',
  {
    id: text('id').primaryKey(),
    runId: text('run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    agentId: text('agent_id').notNull(),
    status: text('status', { enum: ['running', 'completed', 'failed'] })
      .$type<'running' | 'completed' | 'failed'>()
      .notNull(),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    totalDurationMs: integer('total_duration_ms'),
    rootSpanId: text('root_span_id'),
  },
  (t) => [index('idx_traces_run').on(t.runId)],
)

export const traceSpans = sqliteTable(
  'trace_spans',
  {
    id: text('id').primaryKey(),
    traceId: text('trace_id')
      .notNull()
      .references(() => traces.id, { onDelete: 'cascade' }),
    parentSpanId: text('parent_span_id'),
    name: text('name').notNull(),
    spanType: text('span_type', {
      enum: ['agent_run', 'adapter_call', 'tool_exec', 'llm_inference', 'artifact_write'],
    })
      .$type<'agent_run' | 'adapter_call' | 'tool_exec' | 'llm_inference' | 'artifact_write'>()
      .notNull(),
    status: text('status', { enum: ['ok', 'error'] }).$type<'ok' | 'error'>().notNull(),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    durationMs: integer('duration_ms'),
    attributes: text('attributes', { mode: 'json' }).$type<Record<string, unknown> | null>(),
    errorMessage: text('error_message'),
  },
  (t) => [
    index('idx_trace_spans_trace').on(t.traceId),
    index('idx_trace_spans_parent').on(t.parentSpanId),
  ],
)

export type TraceRow = typeof traces.$inferSelect
export type TraceInsert = typeof traces.$inferInsert
export type TraceSpanRow = typeof traceSpans.$inferSelect
export type TraceSpanInsert = typeof traceSpans.$inferInsert

// ─── 类型导出（推断行类型）─────────────────────────────────
export type AgentRow = typeof agents.$inferSelect
export type AgentInsert = typeof agents.$inferInsert
export type AgentDraftReviewRow = typeof agentDraftReviews.$inferSelect
export type AgentDraftReviewInsert = typeof agentDraftReviews.$inferInsert

export type ConversationRow = typeof conversations.$inferSelect
export type ConversationInsert = typeof conversations.$inferInsert

export type ProjectRow = typeof projects.$inferSelect
export type ProjectInsert = typeof projects.$inferInsert
export type ProjectTaskRow = typeof projectTasks.$inferSelect
export type ProjectTaskInsert = typeof projectTasks.$inferInsert
export type ProjectTaskDependencyRow = typeof projectTaskDependencies.$inferSelect
export type ProjectTaskDependencyInsert = typeof projectTaskDependencies.$inferInsert
export type ProjectEventRow = typeof projectEvents.$inferSelect
export type ProjectEventInsert = typeof projectEvents.$inferInsert
export type ProjectEventOutboxRow = typeof projectEventOutbox.$inferSelect
export type ProjectEventOutboxInsert = typeof projectEventOutbox.$inferInsert
export type ProjectApprovalRow = typeof projectApprovals.$inferSelect
export type ProjectApprovalInsert = typeof projectApprovals.$inferInsert
export type ProjectCheckpointRow = typeof projectCheckpoints.$inferSelect
export type ProjectCheckpointInsert = typeof projectCheckpoints.$inferInsert
export type ProjectRecoveryDecisionRow = typeof projectRecoveryDecisions.$inferSelect
export type ProjectRecoveryDecisionInsert = typeof projectRecoveryDecisions.$inferInsert
export type ArtifactProvenanceRow = typeof artifactProvenance.$inferSelect
export type ArtifactProvenanceInsert = typeof artifactProvenance.$inferInsert
export type ProjectReleaseManifestRow = typeof projectReleaseManifests.$inferSelect
export type ProjectReleaseManifestInsert = typeof projectReleaseManifests.$inferInsert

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

export type AttachmentRow = typeof attachments.$inferSelect
export type AttachmentInsert = typeof attachments.$inferInsert

export type AgentRunRow = typeof agentRuns.$inferSelect
export type AgentRunInsert = typeof agentRuns.$inferInsert
export type ToolInvocationRow = typeof toolInvocations.$inferSelect
export type ToolInvocationInsert = typeof toolInvocations.$inferInsert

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

export type SessionRetroRow = typeof sessionRetros.$inferSelect
export type SessionRetroInsert = typeof sessionRetros.$inferInsert

export type WorkerNodeRow = typeof workerNodes.$inferSelect
export type WorkerNodeInsert = typeof workerNodes.$inferInsert
export type WorkerLeaseRow = typeof workerLeases.$inferSelect
export type WorkerLeaseInsert = typeof workerLeases.$inferInsert
export type ReviewResultRow = typeof reviewResults.$inferSelect
export type ReviewResultInsert = typeof reviewResults.$inferInsert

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

// ─── V4 Cloud: Quotas ─────────────────────────────────────────
export const quotas = sqliteTable('quotas', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  resource: text('resource').notNull(),
  limit: integer('limit').notNull(),
  used: integer('used').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export type QuotaRow = typeof quotas.$inferSelect
export type QuotaInsert = typeof quotas.$inferInsert

// ─── Review Cycles ─────────────────────────────────────────
// ─── Audit Events ────────────────────────────────────────────
export const auditEvents = sqliteTable(
  'audit_events',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id'),
    entityType: text('entity_type').notNull(), // 'project'|'task'|'run'|'approval'|'tool_invocation'|'review'
    entityId: text('entity_id').notNull(),
    action: text('action').notNull(), // 'created'|'updated'|'deleted'|'approved'|'rejected'|'completed'|'failed'
    actorId: text('actor_id'),
    metadata: text('metadata'), // JSON
    eventOrdinal: integer('event_ordinal').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_audit_events_project_ordinal').on(t.projectId, t.eventOrdinal),
    index('idx_audit_events_entity').on(t.entityType, t.entityId, t.eventOrdinal),
    index('idx_audit_events_action').on(t.action, t.createdAt),
  ],
)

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

export type GitHubConnectionRow = typeof githubConnections.$inferSelect
export type GitHubConnectionInsert = typeof githubConnections.$inferInsert
export type GitHubPrRow = typeof githubPrs.$inferSelect
export type GitHubPrInsert = typeof githubPrs.$inferInsert

export type AuditEventRow = typeof auditEvents.$inferSelect
export type AuditEventInsert = typeof auditEvents.$inferInsert

// ─── V2.3/2.4 type exports ──────────────────────────────────────
export type McpServerConfigRow = typeof mcpServerConfigs.$inferSelect
export type McpServerConfigInsert = typeof mcpServerConfigs.$inferInsert
export type NotificationEventRow = typeof notificationEvents.$inferSelect
export type NotificationEventInsert = typeof notificationEvents.$inferInsert
export type WebhookDeliveryRow = typeof webhookDeliveries.$inferSelect
export type WebhookDeliveryInsert = typeof webhookDeliveries.$inferInsert
export type CronRunRow = typeof cronRuns.$inferSelect
export type CronRunInsert = typeof cronRuns.$inferInsert
export type ExportJobRow = typeof exportJobs.$inferSelect
export type ExportJobInsert = typeof exportJobs.$inferInsert
export type ProtocolHubConnectionRow = typeof protocolHubConnections.$inferSelect
export type ProtocolHubConnectionInsert = typeof protocolHubConnections.$inferInsert
export type TrustDomainRow = typeof trustDomains.$inferSelect
export type TrustDomainInsert = typeof trustDomains.$inferInsert
export type TrustContractRow = typeof trustContracts.$inferSelect
export type TrustContractInsert = typeof trustContracts.$inferInsert
export type FederatedMeshRouteRow = typeof federatedMeshRoutes.$inferSelect
export type FederatedMeshRouteInsert = typeof federatedMeshRoutes.$inferInsert
export type FederationPartnerRow = typeof federationPartners.$inferSelect
export type FederationPartnerInsert = typeof federationPartners.$inferInsert
export type FederationPartnerEvidenceRow = typeof federationPartnerEvidence.$inferSelect
export type FederationPartnerEvidenceInsert = typeof federationPartnerEvidence.$inferInsert
export type FederationBoundaryRow = typeof federationBoundaries.$inferSelect
export type FederationBoundaryInsert = typeof federationBoundaries.$inferInsert
export type FederationCredentialRow = typeof federationCredentials.$inferSelect
export type FederationCredentialInsert = typeof federationCredentials.$inferInsert
export type SettlementRecordRow = typeof settlementRecords.$inferSelect
export type SettlementRecordInsert = typeof settlementRecords.$inferInsert
export type BillingBudgetRow = typeof billingBudgets.$inferSelect
export type BillingBudgetInsert = typeof billingBudgets.$inferInsert
export type BillingCostRecordRow = typeof billingCostRecords.$inferSelect
export type BillingCostRecordInsert = typeof billingCostRecords.$inferInsert
export type TrustedMarketplaceEntryRow = typeof trustedMarketplaceEntries.$inferSelect
export type TrustedMarketplaceEntryInsert = typeof trustedMarketplaceEntries.$inferInsert
export type IndustryPackInstallationRow = typeof industryPackInstallations.$inferSelect
export type IndustryPackInstallationInsert = typeof industryPackInstallations.$inferInsert
export type SovereignDataPolicyRow = typeof sovereignDataPolicies.$inferSelect
export type SovereignDataPolicyInsert = typeof sovereignDataPolicies.$inferInsert
export type MultiClusterSiteRow = typeof multiClusterSites.$inferSelect
export type MultiClusterSiteInsert = typeof multiClusterSites.$inferInsert
export type ProtocolLabExperimentRow = typeof protocolLabExperiments.$inferSelect
export type ProtocolLabExperimentInsert = typeof protocolLabExperiments.$inferInsert

// ─── V7 Federation Runtime ────────────────────────────────────
export const protocolHubConnections = sqliteTable(
  'protocol_hub_connections',
  {
    id: text('id').primaryKey(),
    protocolType: text('protocol_type').notNull(),
    peerName: text('peer_name').notNull(),
    endpointUrl: text('endpoint_url').notNull(),
    requestedVersion: text('requested_version').notNull(),
    negotiatedVersion: text('negotiated_version'),
    status: text('status').notNull().default('planned'),
    compatibilityNote: text('compatibility_note'),
    lastCheckedAt: integer('last_checked_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_protocol_hub_connections_status_updated').on(t.status, t.updatedAt),
    index('idx_protocol_hub_connections_protocol_type').on(t.protocolType),
  ],
)

export const trustDomains = sqliteTable(
  'trust_domains',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    issuer: text('issuer').notNull(),
    audience: text('audience').notNull(),
    identitySubject: text('identity_subject').notNull(),
    trustPolicy: text('trust_policy').notNull(),
    status: text('status').notNull().default('active'),
    rotatedAt: integer('rotated_at'),
    revokedAt: integer('revoked_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_trust_domains_status_updated').on(t.status, t.updatedAt),
    index('idx_trust_domains_issuer_audience').on(t.issuer, t.audience),
  ],
)

export const trustContracts = sqliteTable(
  'trust_contracts',
  {
    id: text('id').primaryKey(),
    trustDomainId: text('trust_domain_id')
      .notNull()
      .references(() => trustDomains.id, { onDelete: 'cascade' }),
    policyName: text('policy_name').notNull(),
    scope: text('scope').notNull(),
    policyJson: text('policy_json').notNull(),
    status: text('status').notNull().default('active'),
    expiresAt: integer('expires_at'),
    manualOverrideBy: text('manual_override_by'),
    manualOverrideReason: text('manual_override_reason'),
    conflictNote: text('conflict_note'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_trust_contracts_status_updated').on(t.status, t.updatedAt),
    index('idx_trust_contracts_domain_scope').on(t.trustDomainId, t.scope),
  ],
)

export const federatedMeshRoutes = sqliteTable(
  'federated_mesh_routes',
  {
    id: text('id').primaryKey(),
    sourceDomainId: text('source_domain_id')
      .notNull()
      .references(() => trustDomains.id, { onDelete: 'cascade' }),
    targetDomainId: text('target_domain_id')
      .notNull()
      .references(() => trustDomains.id, { onDelete: 'cascade' }),
    protocolHubConnectionId: text('protocol_hub_connection_id').references(() => protocolHubConnections.id, {
      onDelete: 'set null',
    }),
    delegationChain: text('delegation_chain').notNull().default('[]'),
    routingMode: text('routing_mode').notNull().default('primary'),
    failoverStrategy: text('failover_strategy').notNull().default('retry'),
    status: text('status').notNull().default('planned'),
    lastDecision: text('last_decision'),
    lastError: text('last_error'),
    replayCursor: text('replay_cursor'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_federated_mesh_routes_status_updated').on(t.status, t.updatedAt),
    index('idx_federated_mesh_routes_source_target').on(t.sourceDomainId, t.targetDomainId),
  ],
)

export const federationPartners = sqliteTable(
  'federation_partners',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    name: text('name').notNull(),
    partnerType: text('partner_type').notNull().default('external'),
    status: text('status').notNull().default('draft'),
    trustLevel: text('trust_level').notNull().default('T0'),
    sourceTrustDomainId: text('source_trust_domain_id').references(() => trustDomains.id, { onDelete: 'set null' }),
    meshRouteId: text('mesh_route_id').references(() => federatedMeshRoutes.id, { onDelete: 'set null' }),
    contactRef: text('contact_ref'),
    createdBy: text('created_by').notNull(),
    trustPolicyVersion: text('trust_policy_version'),
    evidenceSnapshotHash: text('evidence_snapshot_hash'),
    controlResults: text('control_results', { mode: 'json' }).$type<Record<string, string>>().notNull().default(sql`'{}'`),
    trustDecision: text('trust_decision'),
    trustDecisionReason: text('trust_decision_reason'),
    reviewedAt: integer('reviewed_at'),
    activatedAt: integer('activated_at'),
    suspendedAt: integer('suspended_at'),
    revokedAt: integer('revoked_at'),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_federation_partners_org_status_updated').on(t.organizationId, t.status, t.updatedAt),
    index('idx_federation_partners_trust_level_updated').on(t.trustLevel, t.updatedAt),
  ],
)

export const federationPartnerEvidence = sqliteTable(
  'federation_partner_evidence',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    partnerId: text('partner_id')
      .notNull()
      .references(() => federationPartners.id, { onDelete: 'cascade' }),
    evidenceType: text('evidence_type').notNull(),
    sourceRef: text('source_ref').notNull(),
    checksum: text('checksum').notNull(),
    verificationStatus: text('verification_status').notNull().default('pending'),
    expiresAt: integer('expires_at'),
    reviewedBy: text('reviewed_by'),
    reviewedAt: integer('reviewed_at'),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_federation_partner_evidence_partner_type_updated').on(t.partnerId, t.evidenceType, t.updatedAt),
    index('idx_federation_partner_evidence_org_updated').on(t.organizationId, t.updatedAt),
  ],
)

export const federationBoundaries = sqliteTable(
  'federation_boundaries',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    partnerId: text('partner_id')
      .notNull()
      .references(() => federationPartners.id, { onDelete: 'cascade' }),
    allowedOrganizations: text('allowed_organizations', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    allowedProjects: text('allowed_projects', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    allowedCapabilities: text('allowed_capabilities', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    allowedTools: text('allowed_tools', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    dataClassification: text('data_classification').notNull().default('internal'),
    rateLimitProfile: text('rate_limit_profile').notNull().default('standard'),
    approvalProfile: text('approval_profile').notNull().default('human-confirmation'),
    expiresAt: integer('expires_at'),
    version: integer('version').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_federation_boundaries_partner_version').on(t.partnerId, t.version),
    index('idx_federation_boundaries_org_updated').on(t.organizationId, t.updatedAt),
  ],
)

export const federationCredentials = sqliteTable(
  'federation_credentials',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    partnerId: text('partner_id')
      .notNull()
      .references(() => federationPartners.id, { onDelete: 'cascade' }),
    credentialType: text('credential_type').notNull().default('restricted'),
    status: text('status').notNull().default('issued'),
    scopeHash: text('scope_hash').notNull(),
    issuedAt: integer('issued_at').notNull(),
    expiresAt: integer('expires_at'),
    revokedAt: integer('revoked_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_federation_credentials_partner_status_updated').on(t.partnerId, t.status, t.updatedAt),
    index('idx_federation_credentials_org_updated').on(t.organizationId, t.updatedAt),
  ],
)

export const settlementRecords = sqliteTable(
  'settlement_records',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id'),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    meshRouteId: text('mesh_route_id').references(() => federatedMeshRoutes.id, { onDelete: 'set null' }),
    partnerName: text('partner_name').notNull(),
    usageWindowStartAt: integer('usage_window_start_at').notNull(),
    usageWindowEndAt: integer('usage_window_end_at').notNull(),
    usageUnits: real('usage_units').notNull().default(0),
    currency: text('currency').notNull().default('USD'),
    amountMicros: integer('amount_micros').notNull().default(0),
    invoiceNumber: text('invoice_number'),
    evidenceRef: text('evidence_ref'),
    status: text('status').notNull().default('draft'),
    disputedAt: integer('disputed_at'),
    settledAt: integer('settled_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_settlement_records_org_project_updated').on(t.organizationId, t.projectId, t.updatedAt),
    index('idx_settlement_records_status_updated').on(t.status, t.updatedAt),
    index('idx_settlement_records_partner_window').on(t.partnerName, t.usageWindowStartAt),
  ],
)

export const billingBudgets = sqliteTable(
  'billing_budgets',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    name: text('name').notNull(),
    limitMicros: integer('limit_micros').notNull(),
    usedMicros: integer('used_micros').notNull().default(0),
    period: text('period', { enum: ['daily', 'weekly', 'monthly', 'quarterly'] }).notNull(),
    alertThreshold: integer('alert_threshold').notNull().default(80),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_billing_budgets_project_updated').on(t.projectId, t.updatedAt),
    index('idx_billing_budgets_enabled_updated').on(t.enabled, t.updatedAt),
  ],
)

export const billingCostRecords = sqliteTable(
  'billing_cost_records',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    tokensInput: integer('tokens_input').notNull(),
    tokensOutput: integer('tokens_output').notNull(),
    costMicros: integer('cost_micros').notNull(),
    currency: text('currency').notNull().default('USD'),
    timestamp: integer('timestamp').notNull(),
  },
  (t) => [
    index('idx_billing_cost_records_project_timestamp').on(t.projectId, t.timestamp),
    index('idx_billing_cost_records_timestamp').on(t.timestamp),
  ],
)

export const trustedMarketplaceEntries = sqliteTable(
  'trusted_marketplace_entries',
  {
    id: text('id').primaryKey(),
    packageName: text('package_name').notNull(),
    publisher: text('publisher').notNull(),
    version: text('version').notNull(),
    artifactDigest: text('artifact_digest').notNull(),
    signatureStatus: text('signature_status').notNull().default('unsigned'),
    sbomStatus: text('sbom_status').notNull().default('pending'),
    certificationStatus: text('certification_status').notNull().default('review'),
    revocationStatus: text('revocation_status').notNull().default('active'),
    provenanceRef: text('provenance_ref').notNull(),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_trusted_marketplace_signature_updated').on(t.signatureStatus, t.updatedAt),
    index('idx_trusted_marketplace_certification_updated').on(t.certificationStatus, t.updatedAt),
    index('idx_trusted_marketplace_revocation_updated').on(t.revocationStatus, t.updatedAt),
  ],
)

export const industryPackInstallations = sqliteTable(
  'industry_pack_installations',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    packId: text('pack_id').notNull(),
    packSlug: text('pack_slug').notNull(),
    packName: text('pack_name').notNull(),
    packVersion: text('pack_version').notNull(),
    status: text('status').notNull().default('validated'),
    installedBy: text('installed_by').notNull(),
    installedAt: integer('installed_at').notNull(),
    activatedAt: integer('activated_at'),
    deactivatedAt: integer('deactivated_at'),
    uninstalledAt: integer('uninstalled_at'),
    manifestHash: text('manifest_hash').notNull(),
    checksum: text('checksum').notNull(),
    componentRefs: text('component_refs', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    sourceRefs: text('source_refs', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    evidenceRef: text('evidence_ref').notNull(),
    installationPlan: text('installation_plan').notNull(),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_industry_pack_installations_org_updated').on(t.organizationId, t.updatedAt),
    index('idx_industry_pack_installations_pack_version').on(t.packSlug, t.packVersion),
    uniqueIndex('uq_industry_pack_installations_org_pack').on(t.organizationId, t.packSlug, t.packVersion),
  ],
)

export const sovereignDataPolicies = sqliteTable(
  'sovereign_data_policies',
  {
    id: text('id').primaryKey(),
    dataDomain: text('data_domain').notNull(),
    residencyRegion: text('residency_region').notNull(),
    retentionDays: integer('retention_days').notNull(),
    deletionMode: text('deletion_mode').notNull().default('manual'),
    lineageScope: text('lineage_scope').notNull(),
    exportAllowed: integer('export_allowed').notNull().default(0),
    encryptionProfile: text('encryption_profile').notNull(),
    status: text('status').notNull().default('draft'),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_sovereign_data_status_updated').on(t.status, t.updatedAt),
    index('idx_sovereign_data_residency_region').on(t.residencyRegion, t.dataDomain),
  ],
)

export const multiClusterSites = sqliteTable(
  'multi_cluster_sites',
  {
    id: text('id').primaryKey(),
    clusterName: text('cluster_name').notNull(),
    region: text('region').notNull(),
    provider: text('provider').notNull(),
    namespacePrefix: text('namespace_prefix').notNull(),
    placementMode: text('placement_mode').notNull(),
    workloadCount: integer('workload_count').notNull().default(0),
    desiredReplicas: integer('desired_replicas').notNull().default(0),
    currentReplicas: integer('current_replicas').notNull().default(0),
    driftStatus: text('drift_status').notNull().default('synced'),
    rollbackRevision: text('rollback_revision'),
    status: text('status').notNull().default('standby'),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_multi_cluster_status_updated').on(t.status, t.updatedAt),
    index('idx_multi_cluster_region').on(t.region, t.clusterName),
  ],
)

export const protocolLabExperiments = sqliteTable(
  'protocol_lab_experiments',
  {
    id: text('id').primaryKey(),
    experimentName: text('experiment_name').notNull(),
    protocolFamily: text('protocol_family').notNull(),
    vectorName: text('vector_name').notNull(),
    sandboxScope: text('sandbox_scope').notNull(),
    status: text('status').notNull().default('planned'),
    conformanceScore: integer('conformance_score').notNull().default(0),
    lastRunAt: integer('last_run_at'),
    notes: text('notes'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_protocol_lab_status_updated').on(t.status, t.updatedAt),
    index('idx_protocol_lab_family_vector').on(t.protocolFamily, t.vectorName),
  ],
)

// ─── MCP Server Configs (V2.3) ─────────────────────────────────
export const mcpServerConfigs = sqliteTable('mcp_server_configs', {
  id: text('id').primaryKey(),
  mcp_server_id: text('mcp_server_id').notNull().references(() => mcpServers.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  value: text('value').notNull(),
  created_at: integer('created_at').notNull(),
  updated_at: integer('updated_at').notNull(),
})

// ─── V2 Tables ──────────────────────────────────────────────────
export const mobileSessions = sqliteTable('mobile_sessions', {
  id: text('id').primaryKey(),
  device_name: text('device_name').notNull(),
  device_type: text('device_type'),
  pairing_token_hash: text('pairing_token_hash').notNull(),
  expires_at: integer('expires_at').notNull(),
  last_seen_at: integer('last_seen_at'),
  revoked_at: integer('revoked_at'),
  created_at: integer('created_at').notNull(),
})

export const githubConnections = sqliteTable('github_connections', {
  id: text('id').primaryKey(),
  project_id: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  owner: text('owner').notNull(),
  repo: text('repo').notNull(),
  default_branch: text('default_branch').notNull().default('main'),
  token_secret_ref: text('token_secret_ref'),
  status: text('status').notNull().default('pending'),
  created_at: integer('created_at').notNull(),
})

export const githubPrs = sqliteTable('github_prs', {
  id: text('id').primaryKey(),
  project_id: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  run_id: text('run_id'),
  branch: text('branch').notNull(),
  commit_sha: text('commit_sha'),
  pr_url: text('pr_url'),
  pr_number: integer('pr_number'),
  status: text('status').notNull().default('draft'),
  created_at: integer('created_at').notNull(),
})

export const notificationEvents = sqliteTable('notification_events', {
  id: text('id').primaryKey(),
  project_id: text('project_id'),
  event_type: text('event_type').notNull(),
  channel: text('channel').notNull(),
  title: text('title').notNull(),
  body: text('body'),
  status: text('status').notNull().default('pending'),
  delivered_at: integer('delivered_at'),
  created_at: integer('created_at').notNull(),
})

export const webhookDeliveries = sqliteTable('webhook_deliveries', {
  id: text('id').primaryKey(),
  subscription_id: text('subscription_id').notNull().references(() => webhookSubscriptions.id, { onDelete: 'cascade' }),
  event_id: text('event_id').notNull(),
  payload_hash: text('payload_hash'),
  status: text('status').notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  last_error: text('last_error'),
  created_at: integer('created_at').notNull(),
})

export const cronRuns = sqliteTable('cron_runs', {
  id: text('id').primaryKey(),
  cron_job_id: text('cron_job_id').notNull().references(() => cronJobs.id, { onDelete: 'cascade' }),
  run_id: text('run_id'),
  trigger_time: integer('trigger_time').notNull(),
  status: text('status').notNull().default('running'),
  error: text('error'),
  created_at: integer('created_at').notNull(),
})

export const exportJobs = sqliteTable('export_jobs', {
  id: text('id').primaryKey(),
  project_id: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  export_type: text('export_type').notNull(),
  status: text('status').notNull().default('pending'),
  file_path: text('file_path'),
  file_size: integer('file_size'),
  redaction_level: text('redaction_level').notNull().default('full'),
  error: text('error'),
  created_at: integer('created_at').notNull(),
  completed_at: integer('completed_at'),
})

// ─── V2.7 Feedback Events ───────────────────────────────────────
export const feedbackEvents = sqliteTable(
  'feedback_events',
  {
    id: text('id').primaryKey(),
    type: text('type', { enum: ['bug', 'feature', 'improvement', 'other'] }).notNull(),
    description: text('description').notNull(),
    logSummary: text('log_summary'),
    screenshot: text('screenshot'),
    status: text('status').notNull().default('new'),
    source: text('source').notNull().default('web'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_feedback_events_type').on(t.type),
    index('idx_feedback_events_created').on(t.createdAt),
  ],
)

export type FeedbackEventRow = typeof feedbackEvents.$inferSelect
export type FeedbackEventInsert = typeof feedbackEvents.$inferInsert
