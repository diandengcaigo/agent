# Spec 08 — 数据库 Schema

> Drizzle ORM + SQLite。本 spec 描述核心表的字段、索引、外键级联策略，是 Spec 01 实体和 native multi-agent 调度状态的物理映射。**修改字段需先讨论。**
>
> 8 张「业务表」（agents / conversations / messages / artifacts / workspaces / attachments / agent_runs / tool_invocations）映射 Spec 01 的 7 个核心实体与工具执行账本；`conversation_context_summaries` 是上下文压缩基础设施表；`app_settings` 是单行配置表；`mcp_servers` 是外部 MCP server 全局配置表；`dispatch_tasks` / `task_events` / `pending_handoffs` 是 native multi-agent 调度基础设施表；`agent_skills` / `project_memories` / `session_retros` / `cron_jobs` / `webhook_subscriptions` / `webhook_events` / `review_cycles` / `profiles` / `notification_channels` 是 AgentHub 2.0 team-autonomy 扩展表。

源文件：`src/db/schema.ts`

---

## 设计原则

1. **SQLite 本地文件数据库**，单进程读写，文件位于 `.agenthub-data/agenthub.db`（gitignored）
2. **timestamps 用 `INTEGER` 存 unix ms**（不用 ISO 字符串，省存储 + 比较快）
3. **结构化列用 JSON 文本**（drizzle 的 `text(..., { mode: 'json' })`）。SQLite 不支持原生 JSON 列约束，依赖应用层 zod / 类型校验
4. **boolean 用 `INTEGER 0/1`**（drizzle `mode: 'boolean'`）
5. **外键 + cascade**：会话是 aggregate root，删除时级联清掉 messages / artifacts / workspaces / attachments / agent_runs / conversation_context_summaries
6. **不引入复合主键 / 多列唯一约束**（除 workspaces 的 unique conversationId），关系通过 ID 字段维护

---

## 1. agents

```ts
agents {
  id              text PK           // ag_<nanoid>
  name            text NOT NULL
  avatar          text NOT NULL     // emoji 字面量 or URL
  description     text NOT NULL
  capabilities    text JSON         // string[]
  system_prompt   text NOT NULL
  adapter_name    text NOT NULL     // 'claude-code'|'codex'|'custom'|'mock'
  model_provider  text              // 仅 adapter_name='custom' 时填
  model_id        text              // 同上
  api_key         text              // 该 agent 单独的 key；NULL 走 env
  api_base_url    text              // 该 agent 单独的 endpoint；NULL 走 SDK 默认
  tool_names      text JSON         // string[]，引用 Spec 07
  workspace_path_allowlist text JSON // string[]，空数组表示整个 effective workspace
  mcp_server_ids  text JSON         // string[]，启用的外部 MCP server ids
  skill_ids       text JSON         // string[]，启用的 2.0 skill ids
  is_builtin      int  bool default 0
  is_orchestrator int  bool default 0
  supports_vision int  bool default 0
  created_at      int  NOT NULL
}
```

**约束**：
- `adapter_name='custom'` 时 `model_provider` + `model_id` 必填；`adapter_name='claude-code' | 'codex'` 时 `model_provider=NULL`，`model_id` 可选
- `is_builtin=1` 的 agent 可修改、不可删除（service 层 enforce）
- `api_key` 优先级高于 env var；按 provider / adapter 路由：`deepseek→DEEPSEEK_API_KEY` / `openai→OPENAI_API_KEY` / `volcano-ark→ARK_API_KEY` / `anthropic→ANTHROPIC_API_KEY` / `codex→CODEX_API_KEY 或 OPENAI_API_KEY` / `openai-compatible→per-agent only`
- `api_base_url` 非空时（Claude Code adapter），`api_key` 作为 `ANTHROPIC_AUTH_TOKEN` 传 SDK；`ANTHROPIC_BASE_URL` 设为 `api_base_url`；同时清空 `ANTHROPIC_API_KEY` 防覆盖（详见 Spec 05 ClaudeCodeAdapter）
- `api_base_url` 非空时（Codex adapter），作为 `@openai/codex-sdk` 的 `baseUrl` 传入；`api_key` 作为 SDK `apiKey`（内部 `CODEX_API_KEY`）传入；endpoint 必须支持 Codex/Responses，DeepSeek 等 Chat Completions-only endpoint 走 Custom adapter
- `model_provider='openai-compatible'` 时（Custom adapter），`api_key` 与 `api_base_url` 必填；`api_base_url` 作为 OpenAI SDK `baseURL` 传入，endpoint 必须支持 Chat Completions
- `workspace_path_allowlist=[]` 表示沿用整个 conversation effective workspace；非空时 AgentHub 文件工具与 SDK permission bridge 只允许列出的 workspace-relative 路径及其子路径
- `mcp_server_ids=[]` 表示不启用外部 MCP server；非空时 AgentRunner 只解析存在且 `enabled=true` 的 `mcp_servers` rows 注入 adapter
- `skill_ids=[]` 表示不显式绑定 2.0 skill；内置 seed 和 skill 匹配逻辑可按服务层策略读取 `agent_skills`

**索引**：无（agent 数量小，全表扫描可接受）

---

## 2. mcp_servers

`mcp_servers` 是外部 MCP server 的全局配置表。Agent 通过 `agents.mcp_server_ids` 显式 opt-in；默认没有任何 Agent 启用外部 MCP。

```ts
mcp_servers {
  id          text PK           // mcp_<nanoid>
  name        text UNIQUE       // 命名空间，仅 [a-z0-9_]
  transport   text NOT NULL     // 'stdio'|'sse'
  command     text              // stdio executable
  args        text JSON         // string[]
  env         text JSON         // Record<string,string>
  url         text              // SSE endpoint
  headers     text JSON         // Record<string,string>
  auth_type   text NOT NULL     // 'none'|'oauth_client_credentials'，默认 'none'
  oauth_client_id text          // SSE OAuth client_credentials
  oauth_client_secret text      // SSE OAuth client_credentials
  oauth_scope text              // optional OAuth scope
  trust       text NOT NULL     // 'always'|'ask'，默认 'ask'
  enabled     int  bool default 1
  created_at  int  NOT NULL
}
```

**约束**：
- `name` 只能包含小写字母、数字和下划线；外部工具命名空间形如 `mcp__<name>__<tool>`
- `transport='stdio'` 时 `command` 必填；`transport='sse'` 时 `url` 必填
- headers/env 可写 `${ENV_NAME}` 占位引用环境变量，避免把密钥直接写入 DB
- `auth_type='oauth_client_credentials'` 仅支持 SSE MCP server，使用 MCP SDK OAuth client credentials provider，且不能同时配置 static headers
- 删除 server 时 service 层会从所有 `agents.mcp_server_ids` 中移除对应 id，避免悬空引用
- 外部 MCP server 在 AgentHub workspace 沙箱之外运行；登记和 Agent opt-in 都是显式信任动作

**索引**：`name` unique；server 数量小，其它查询全表扫描可接受。

---

## 3. conversations

```ts
conversations {
  id                       text PK           // conv_<nanoid>
  title                    text NOT NULL
  mode                     text NOT NULL     // 'single'|'group'
  agent_ids                text JSON         // string[]
  pinned_message_ids       text JSON         // string[]，default '[]'
  archived                 int  bool default 0
  fs_write_approval_mode   text NOT NULL default 'review'  // 'auto'|'review'，agent fs_write 审批策略
  project_id               text
  auto_retro_enabled       int bool default 1
  created_at               int  NOT NULL
  updated_at               int  NOT NULL
}
INDEX idx_conv_updated ON (updated_at)
```

**约束**：
- `mode='single'` 时 `agent_ids.length === 1`，`group` 时 `>= 2`
- 群聊里 `is_orchestrator=1` 的 agent 最多 1 个（service 层 enforce）
- `fs_write_approval_mode`：详见 Spec 07「fs_write 审批模式」。人手编辑文件不走审批，只控制 agent
- `project_id=NULL` 表示该会话不进入 2.0 project memory 归属，行为与 1.0 一致
- `auto_retro_enabled=true` 表示会话完成后允许 RetroService 生成 `session_retros` 并沉淀到 `project_memories`；是否触发仍由服务层 gate 决定
- `pinned_message_ids` 上限 5（`PIN_LIMIT_PER_CONVERSATION`，service 层 enforce）；toggle 时**不**更新 `updated_at`（pin 不算「会话活跃」）。UI 入口见 Spec 09

**索引说明**：`idx_conv_updated` 用于侧边栏「按最近活跃排序」列表。

---

## 3. messages

```ts
messages {
  id                  text PK           // msg_<nanoid> / msg_err_<nanoid>
  conversation_id     text NOT NULL  FK→conversations.id  ON DELETE CASCADE
  role                text NOT NULL     // 'user'|'agent'|'system'
  agent_id            text  FK→agents.id  (no cascade)
  parts               text JSON         // MessagePart[]，见 Spec 03
  status              text NOT NULL     // 'streaming'|'complete'|'error'|'aborted'
  parent_message_id   text              // 引用回复目标（同会话内自由引用，不建外键以容忍删除）
  mentioned_agent_ids text JSON         // string[]，default '[]'
  run_id              text              // 关联 agent_runs.id（不建外键，agent run 删除不影响消息保留）
  created_at          int  NOT NULL
}
INDEX idx_messages_conv_created ON (conversation_id, created_at)
```

**约束**：
- `role='agent'` 时 `agent_id` 必填
- `parts` 是数组，类型见 Spec 03（每种 part 的字段）

**特殊 ID 命名**：错误降级消息 ID 用 `msg_err_<nanoid>` 前缀（由 `AgentRunner.emitErrorVisualisation` 生成），便于日志区分。

**索引说明**：`idx_messages_conv_created` 是 hot path —— `MessageList` 拉取一个会话的全部消息按时间排。

---

## 4. artifacts

```ts
artifacts {
  id                  text PK           // art_<nanoid>
  conversation_id     text NOT NULL  FK→conversations.id  ON DELETE CASCADE
  type                text NOT NULL     // 'web_app'|'code_file'|'diff'|'document'|'image'|'ppt'|'project'
  title               text NOT NULL
  content             text JSON NOT NULL // ArtifactContent，见 Spec 04
  version             int  NOT NULL default 1
  parent_artifact_id  text              // 版本链（v2 引用 v1），不建外键
  created_by_agent_id text NOT NULL FK→agents.id
  created_at          int  NOT NULL
}
INDEX idx_artifacts_conv ON (conversation_id)
```

**索引说明**：`ArtifactLibrary` 列表 + 单会话 artifact 卡片渲染都走这个索引。

---

## 5. workspaces

```ts
workspaces {
  id              text PK              // ws_<nanoid>
  conversation_id text NOT NULL UNIQUE FK→conversations.id  ON DELETE CASCADE
  root_path       text NOT NULL        // 绝对路径，物理位于 .agenthub-data/workspaces/<conversationId>/
  mode            text NOT NULL default 'sandbox'  // 'sandbox' | 'local'
  bound_path      text                 // mode='local' 时填，绝对路径；sandbox 时为 null
  created_at      int  NOT NULL
}
```

**1:1 与 conversations**：`UNIQUE(conversation_id)` 保证。

**mode 语义**（详见 Spec 01 + Spec 07）：
- `sandbox`：bash / fs_read / fs_write 的 cwd 用 `root_path`（隔离目录），强制 100MB / 1000 文件配额
- `local`：cwd 用 `bound_path`（用户本机真实目录），不强制配额

**物理目录**：DB 行删除时 cascade 由 SQLite 处理；`root_path` 目录由 `conversation-service.deleteConversation` 手动 `rmSync(...)` 清除（容错：失败仅 warn）。`bound_path` 不删（那是用户的真实项目）。

---

## 6. attachments

```ts
attachments {
  id              text PK              // att_<nanoid>
  conversation_id text NOT NULL FK→conversations.id  ON DELETE CASCADE
  kind            text NOT NULL        // 'image'|'file'
  file_name       text NOT NULL
  file_path       text NOT NULL        // 相对 workspace.root_path，例如 'attachments/<id>-<filename>'
  size            int  NOT NULL
  mime_type       text NOT NULL
  created_at      int  NOT NULL
}
INDEX idx_attachments_conv ON (conversation_id)
```

**约束**：
- `file_path` 始终在 `workspace.rootPath` 子树内（防越权，由上传 handler enforce）
- 单会话上限：100MB / 1000 文件（详见 CLAUDE.md §5.3）

**与 Message 的关系**：发消息时把附件 ID 传给 `sendMessage`，service 把每个附件转成对应的 `image_attachment` / `file_attachment` MessagePart 塞到 message.parts 里（见 Spec 03）。附件本身不删除，可被多条消息引用。

---

## 7. agent_runs

```ts
agent_runs {
  id                  text PK           // run_<nanoid>
  conversation_id     text NOT NULL FK→conversations.id  ON DELETE CASCADE
  agent_id            text NOT NULL FK→agents.id
  trigger_message_id  text              // 可空：错误降级 run 没有触发消息
  status              text NOT NULL     // 'queued'|'running'|'complete'|'failed'|'aborted'
  error               text              // failed 时存错误概要
  parent_run_id       text              // Orchestrator 派出的子 run 指向父 run
  usage               text JSON         // RunUsage：{ inputTokens, outputTokens, cacheCreationTokens, cacheReadTokens, lastInputTokens?, model? }；null = 该 run 未上报（mock / 中途失败）
  started_at          int  NOT NULL
  finished_at         int               // null = 仍在 running
}
INDEX idx_runs_parent ON (parent_run_id)
```

**索引说明**：`idx_runs_parent` 用于 DispatchPlanCard 聚合子 run 状态（按 parent_run_id 拿子 run 列表）。

**生命周期**：`queued → running → (complete|failed|aborted)`，单向流转，service 层 enforce 不允许回退。

---

## 8. conversation_context_summaries

```ts
conversation_context_summaries {
  id                       text PK           // ctx_<nanoid>
  conversation_id          text NOT NULL FK→conversations.id ON DELETE CASCADE
  summary                  text NOT NULL     // 压缩后的长期上下文摘要
  covered_until_message_id text NOT NULL     // 摘要覆盖到的最后一条 message
  covered_until_created_at int  NOT NULL     // 对应 message.created_at，查询候选消息时用
  source_message_count     int  NOT NULL     // 本次参与压缩的 message 数
  token_estimate           int  NOT NULL     // summary 粗略 token 估算
  model_provider           text              // 生成摘要的 provider；启发式 fallback 时为 NULL
  model_id                 text              // 生成摘要的模型；启发式 fallback 时为 NULL
  created_at               int  NOT NULL
}
INDEX idx_context_summaries_conv_created ON (conversation_id, created_at)
```

**语义**：该表是上下文基础设施，不是聊天记录。用户聊天原文仍完整保留在 `messages` 表；summary 只在 LLM 上下文注入时消费。多次 compact 时保留历史 summary 行，读取时默认只取同一 conversation 最新一条。

**覆盖范围**：`covered_until_created_at` 之前且非 pinned 的普通历史可由 summary 代表；pinned messages 仍按 Spec 13 永远注入原文占位版本。

**为什么不放进 messages**：summary 不是用户/agent 发言，混进聊天消息会污染会话时间线、撤回/编辑语义和未读逻辑。UI 需要反馈时由 service 额外写一条 `role='system'` 的提示消息，但真实可消费摘要仍以本表为准。

---

## 9. app_settings

```ts
app_settings {
  id                  text PK             // 固定 'singleton'，单行表
  anthropic_api_key   text                // Anthropic / Claude Code 用
  anthropic_base_url  text                // 第三方网关（anyrouter 等）；非空时 anthropic_api_key 作 AUTH_TOKEN
  openai_api_key      text                // OpenAI provider
  deepseek_api_key    text                // DeepSeek provider
  ark_api_key         text                // 火山方舟 provider
  companion_mode      text NOT NULL       // 'off' | 'lan' | 'tailnet'，默认 'off'
  mobile_device_token text                // 移动端 P0 设备 token；后续替换为 device_sessions
  deployment_publish_enabled int NOT NULL // boolean，默认 false
  deployment_publish_dir     text         // 外部静态发布目录，绝对路径
  deployment_public_base_url text         // 外部静态服务公开根 URL
  updated_at          int  NOT NULL
}
```

**为什么单行表**：本地单用户场景，全局只有一份 API 配置。建表是为了让用户走 UI 改而不是编辑 `.env.local`；用 KV 表会让每个 key 一行查询，反而麻烦。`id='singleton'` 是约定常量（`src/server/settings-service.ts:SINGLETON_ID`），insert / upsert 都走它。

**约束**：
- 所有字段可空。空 / 空串归一为 `NULL`（`settings-service.normalize` 处理）
- 与 `agents.api_key` / `agents.api_base_url` 不冲突：per-agent 字段优先级最高，本表是「全局兜底」
- **不**外键关联 agents（provider 与 agent 是多对多关系，agent 通过 `model_provider` / `adapter_name` 选 key）
- `deployment_publish_enabled=true` 只有在 `deployment_publish_dir` 与 `deployment_public_base_url` 均非空时才会让 `deploy_artifact` / `deploy_workspace` 尝试外部静态发布；否则仍只生成本地静态部署。

**Key 解析优先级**（详见 Spec 05「API key fallback」与 `agent-runner.ts:buildAdapterInput`）：

```
1. agents.api_key           — per-agent override（最高）
2. app_settings.<provider>  — 用户在设置面板自填
3. process.env.<PROVIDER>   — .env.local 兜底
4. ~/.claude/.credentials.json — 仅 Claude Code adapter 的 OAuth fallback；Codex adapter 默认使用 AgentHub 隔离的 `<dataDir>/codex-home`，不读取用户本机 `~/.codex`
```

`anthropic_base_url` 的解析同链：`agents.api_base_url` → `app_settings.anthropic_base_url` → `process.env.ANTHROPIC_BASE_URL` → SDK 默认。Codex 不读全局 base URL，只接受 per-agent `agents.api_base_url` 或 SDK 默认 endpoint，避免 CC Switch / 本机 `~/.codex` 配置影响 AgentHub。Custom `openai-compatible` 也不读全局 base URL，必须由 agent 自己携带 `api_base_url`。

**索引**：无（单行查询不需要）。

**桌面版（Electron）兼容**：本表是「全局 key」的唯一持久化点，**不**引入 keychain / safeStorage 等第三方存储，详见 CLAUDE.md §5.4 与 Spec 11。Electron 下 DB 文件位置改为 `app.getPath('userData')`，本表语义不变。

---

## 10. tool_invocations

`tool_invocations` 记录每次工具调用的治理与审计凭证。内部桥接、适配器和调度器都应通过治理层写入这张表。

```ts
tool_invocations {
  id              text PK
  project_id      text nullable FK projects(id) ON DELETE SET NULL
  conversation_id text NOT NULL FK conversations(id) ON DELETE CASCADE
  run_id          text NOT NULL
  agent_id        text NOT NULL FK agents(id)
  tool_name       text NOT NULL
  status          text NOT NULL   // 'running'|'complete'|'failed'|'aborted'
  risk_level      text NOT NULL   // 'low'|'medium'|'high'
  approval_id     text nullable FK project_approvals(id) ON DELETE SET NULL
  input           json
  input_hash      text NOT NULL
  receipt         json nullable
  output          json nullable
  output_hash     text nullable
  error_json      json nullable
  created_at      integer NOT NULL
  started_at      integer NOT NULL
  finished_at     integer nullable
  updated_at      integer NOT NULL
}
INDEX(project_id, started_at)
INDEX(conversation_id, started_at)
INDEX(run_id, started_at)
INDEX(tool_name, started_at)
INDEX(status, started_at)
```

**语义**：
- `input` 与 `output` 存托管型 JSON，不存原始二进制。
- `input_hash` 用于审计、去重和幂等核对。
- `receipt` 记录最终可读的治理摘要。
- `approval_id` 预留给未来审批中心或外部治理回填。

**为什么放在单独表里**：tool invocation 的生命周期比 message / task 更细粒度，必须能单独查询、单独回放，并和 project audit 对齐。

## 10.1 project_checkpoints / project_recovery_decisions / artifact_provenance / project_release_manifests

这些表支撑 Project Recovery Center、Artifact Provenance 和 Release Manifest：

```ts
project_checkpoints {
  id           text PK
  project_id   text FK projects(id) ON DELETE CASCADE
  label        text NOT NULL
  summary      text
  snapshot     text JSON NOT NULL
  created_by   text NOT NULL
  created_at   integer NOT NULL
}
INDEX(project_id, created_at)

project_recovery_decisions {
  id            text PK
  project_id    text FK projects(id) ON DELETE CASCADE
  checkpoint_id text FK project_checkpoints(id) ON DELETE SET NULL
  action        text NOT NULL
  status        text NOT NULL
  actor_id      text NOT NULL
  reason        text
  payload       text JSON NOT NULL
  created_at    integer NOT NULL
}
INDEX(project_id, created_at)
INDEX(project_id, action, created_at)

artifact_provenance {
  id                 text PK
  artifact_id        text UNIQUE FK artifacts(id) ON DELETE CASCADE
  project_id         text FK projects(id) ON DELETE CASCADE nullable
  conversation_id    text FK conversations(id) ON DELETE CASCADE
  source_kind        text NOT NULL // 'agent_tool'|'user_edit'|'system_generated'
  agent_id           text FK agents(id) nullable
  run_id             text nullable
  task_id            text FK project_tasks(id) ON DELETE SET NULL nullable
  tool_invocation_id text FK tool_invocations(id) ON DELETE SET NULL nullable
  receipt            text JSON nullable
  created_at         integer NOT NULL
}
INDEX(project_id, created_at)
INDEX(artifact_id)

project_release_manifests {
  id          text PK
  project_id  text FK projects(id) ON DELETE CASCADE
  title       text NOT NULL
  summary     text
  snapshot    text JSON NOT NULL
  created_by  text NOT NULL
  created_at  integer NOT NULL
}
INDEX(project_id, created_at)
```

---

## 11. dispatch_tasks

`dispatch_tasks` 存储每个计划任务或 handoff 下游任务的 scheduler-owned 当前状态。

```ts
dispatch_tasks {
  id                   text PK
  conversation_id      text FK conversations(id) ON DELETE CASCADE
  parent_run_id        text
  child_run_id         text nullable
  task_id              text
  agent_id             text FK agents(id)
  plan_item            json DispatchPlanItem
  current_state        text DispatchTaskState
  state_version        integer
  last_event_sequence  integer
  created_at           integer
  updated_at           integer
}
UNIQUE(parent_run_id, task_id)
INDEX(parent_run_id)
```

`DispatchTaskState`：

```text
queued | assigned | running | waiting_dependency | waiting_input | waiting_approval | verifying | handed_off | completed | failed | cancelled
```

只有 AgentHub 可以更新 `current_state`；agent report 是调度策略输入，不是直接状态写入。

## 12. task_events

`task_events` 是 dispatch task 的 append-only 审计、回放和 UI 时间线。

```ts
task_events {
  event_ordinal        integer PK autoincrement
  id                   text UNIQUE
  conversation_id      text FK conversations(id) ON DELETE CASCADE
  dispatch_task_row_id text FK dispatch_tasks(id) ON DELETE CASCADE
  run_id               text
  task_id              text
  agent_id             text nullable
  type                 text
  sequence             integer
  schema_version       integer
  actor_type           text
  actor_id             text nullable
  correlation_id       text
  causation_id         text nullable
  idempotency_key      text nullable
  payload              json TaskEventPayloadMap[type]
  created_at           integer
}
UNIQUE(dispatch_task_row_id, sequence)
UNIQUE(dispatch_task_row_id, idempotency_key) WHERE idempotency_key IS NOT NULL
INDEX(conversation_id, event_ordinal)
```

Task-local ordering 使用 `(dispatchTaskRowId, sequence)`。Conversation-level replay 使用 SQLite 全局 autoincrement 的 `eventOrdinal`。`causationId` 指向真实的上游 `TaskEvent.id`；`idempotencyKey` 是 event-level key，不能复用裸 request/dispatch key。

`TaskEvent` 是 typed discriminated union，派生自 `TaskEventPayloadMap`，并带有 sequence、eventOrdinal、schemaVersion、actorType、correlationId、causationId 和 event-level idempotencyKey。

## 13. pending_handoffs

`pending_handoffs` 存储可编辑交接审批卡和最终派发决策。

```ts
pending_handoffs {
  id                         text PK
  conversation_id            text FK conversations(id) ON DELETE CASCADE
  parent_run_id              text
  source_task_id             text
  from_agent_id              text
  suggested_to_agent_id      text nullable
  resolved_to_agent_id       text nullable
  original_request           json AgentHandoffRequest
  editable_draft             json PendingHandoffEditableDraft
  agent_suggested_risk       text nullable
  system_risk_level          text
  system_risk_reasons        json RiskReason[]
  lineage                    json string[]
  handoff_depth              integer
  request_key                text
  dispatch_key               text nullable
  requested_event_id         text
  pending_approval_event_id  text nullable
  status                     text
  version                    integer
  resolved_by                text nullable
  dispatched_task_id         text nullable
  dispatch_attempted_at      integer nullable
  created_at                 integer
  resolved_at                integer nullable
}
UNIQUE(request_key)
UNIQUE(dispatch_key) WHERE dispatch_key IS NOT NULL
```

审批使用 `version` 乐观锁。审批事务必须原子更新 pending row、创建下游 `dispatch_tasks` row、写入 `handoff_approved` / `handoff_dispatched` task events，并记录 `dispatchedTaskId` / `dispatchKey`。重复审批不得创建重复下游任务。

---

## 14. AgentHub 2.0 team-autonomy tables

这些表支撑 `docs/PRD-AgentHub-2.0-team-autonomy.md` 中的 Skill、Project Memory、Retro、Automation、Review、Profile、Notification。当前状态是 stabilization / MVP 深化中：schema 与 bootstrap 已落地，`/management` 已提供 MVP operator surface，但不能据此宣称 Native Multi-Agent formal v1.0；formal v1.0 仍由 provider smoke 凭证门禁阻塞。

### 14.1 agent_skills

```ts
agent_skills {
  id               text PK
  agent_id         text FK agents(id) ON DELETE CASCADE nullable
  name             text NOT NULL
  description      text NOT NULL
  content          text NOT NULL
  trigger_keywords text JSON default []
  tags             text JSON default []
  use_count        integer default 0
  success_rate     real default 0
  last_used_at     integer nullable
  created_at       integer NOT NULL
  updated_at       integer NOT NULL
}
INDEX(agent_id)
INDEX(name)
```

`agent_id=NULL` 表示全局 skill。`agents.skill_ids` 可显式绑定 skill；服务层仍可按关键词、tag、使用统计做匹配。

### 14.2 project_memories / session_retros

```ts
project_memories {
  id                text PK
  project_id        text NOT NULL
  type              text NOT NULL // 'fact'|'decision'|'lesson'|'convention'
  content           text NOT NULL
  source            text NOT NULL // 'agent'|'user'|'retro'
  source_session_id text
  relevance_score   integer default 0
  created_at        integer NOT NULL
  updated_at        integer NOT NULL
}
INDEX(project_id, type)

session_retros {
  id                text PK
  conversation_id   text FK conversations(id) ON DELETE CASCADE
  project_id        text NOT NULL
  summary           text NOT NULL default ''
  key_decisions     text JSON default []
  artifact_ids      text JSON default []
  pitfalls          text JSON default []
  lessons_learned   text JSON default []
  agent_performance text JSON default {}
  created_at        integer NOT NULL
  model_used        text
  token_usage       integer
}
INDEX(project_id, created_at)
```

`project_memories` 是跨会话可检索事实层；`session_retros` 是会话结束后的复盘快照。`conversations.project_id` 为空时不应写入 project-level memory。

### 14.3 cron_jobs / webhook_subscriptions / webhook_events

```ts
cron_jobs {
  id              text PK
  name            text NOT NULL
  schedule        text NOT NULL
  prompt          text NOT NULL
  skill_ids       text JSON default []
  agent_id        text FK agents(id)
  conversation_id text FK conversations(id)
  enabled         int bool default 1
  last_run_at     integer
  last_run_status text // 'success'|'failed'
  next_run_at     integer NOT NULL
  created_at      integer NOT NULL
  updated_at      integer NOT NULL
}

webhook_subscriptions {
  id              text PK
  name            text UNIQUE
  path            text UNIQUE
  secret          text NOT NULL
  prompt          text NOT NULL
  skill_ids       text JSON default []
  agent_id        text FK agents(id)
  conversation_id text FK conversations(id)
  enabled         int bool default 1
  created_at      integer NOT NULL
}

webhook_events {
  id              text PK
  subscription_id text FK webhook_subscriptions(id)
  payload         text NOT NULL
  status          text NOT NULL default 'received'
  run_id          text
  created_at      integer NOT NULL
}
```

Cron rows represent scheduled agent prompts. Webhook subscriptions expose named inbound routes under the server API, and `webhook_events` records received payload processing state.

### 14.4 review_cycles

```ts
review_cycles {
  id                text PK
  conversation_id   text FK conversations(id) ON DELETE CASCADE
  reviewer_agent_id text FK agents(id)
  reviewee_agent_id text FK agents(id)
  trigger           text NOT NULL // 'auto'|'manual'
  status            text NOT NULL // 'pending'|'in_progress'|'completed'|'rejected'
  review_prompt     text
  feedback          text
  strengths         text JSON
  improvements      text JSON
  created_at        integer NOT NULL
  completed_at      integer
}
```

Review cycles track agent peer-review work. They are 2.0 quality-loop state, separate from Native Multi-Agent handoff approval state.

### 14.5 profiles / notification_channels

```ts
profiles {
  id          text PK
  name        text UNIQUE
  description text default ''
  config      text JSON default {}
  is_active   int bool default 0
  created_at  integer NOT NULL
}

notification_channels {
  id         text PK
  name       text NOT NULL
  type       text NOT NULL // 'webhook'|'email'|'feishu'|'telegram'
  config     text JSON default {}
  enabled    int bool default 1
  created_at integer NOT NULL
}
```

Profiles capture named local operating configurations. Notification channels are generic sinks for run/automation events; individual channel type behavior is service-layer policy, not encoded as separate tables.

---

## Cascade 关系图

```
conversations  ─── CASCADE ──┬─► messages
                             ├─► artifacts
                             ├─► workspaces  (1:1)
                             ├─► attachments
                             ├─► agent_runs
                             ├─► tool_invocations
                             ├─► conversation_context_summaries
                             ├─► session_retros
                             └─► review_cycles

agents ──(no cascade)──── messages.agent_id
                          artifacts.created_by_agent_id
                          agent_runs.agent_id
                          cron_jobs.agent_id
                          webhook_subscriptions.agent_id
                          review_cycles.reviewer_agent_id / reviewee_agent_id

app_settings ──(独立，无外键)── 单行表，与任何业务表都无 FK 关系
```

**为什么 agents 不 cascade**：删除 agent 不应抹掉历史消息/产物（用户期望「已停用 agent」的灰态保留记录）。前端展示时检测 `agentId` 找不到 → 渲染 stub。

---

## JSON 列规范

所有 `text JSON` 列存的是 **trusted internal data**，由服务端写入，前端读出。不存任意用户输入；用户输入（message content / agent description）走单独的 text 列。

| 列 | 类型 | 说明 |
|---|---|---|
| `agents.capabilities` | `string[]` | 能力标签 |
| `agents.tool_names` | `string[]` | 引用 Spec 07 的工具名 |
| `agents.skill_ids` | `string[]` | 显式绑定的 2.0 skill ids |
| `conversations.agent_ids` | `string[]` | 参与的 agent |
| `conversations.pinned_message_ids` | `string[]` | 用户 pin 的消息 |
| `messages.parts` | `MessagePart[]` | 见 Spec 03 |
| `messages.mentioned_agent_ids` | `string[]` | @ 的 agent |
| `artifacts.content` | `ArtifactContent` | 见 Spec 04，按 type 分发的可辨联合 |

**修改 JSON 列结构时**：旧数据按旧 schema 解析仍合法（向后兼容），否则需要写 migration 脚本（见下节）。

---

## 迁移规范

**开发期**：直接 `pnpm db:push` 让 drizzle-kit 推 schema 到 SQLite。**注意**：drizzle-kit 对带 FK 的列类型变更有时会失败（SQLite 限制），此时写一次性 ALTER TABLE 脚本，命名格式 `src/db/migrate-<topic>.ts`（如 `migrate-add-read-attachment.ts`），用 `tsx src/db/migrate-xxx.ts` 跑。这些脚本跑完不删除（留作历史 + 用 `IF NOT EXISTS` 可重入）。

**生产期**：暂无（项目为本地运行）。如未来要 ship 给用户，应改用 drizzle-kit 的 generate + journal 模式。

---

## ID 前缀对照表

| 实体 | 前缀 | 例 |
|---|---|---|
| Agent | `ag_` | `ag_uQp4Vs8z` |
| Conversation | `conv_` | `conv_KbN6xq2L` |
| Message | `msg_` / `msg_err_` | `msg_xY3w...` |
| Artifact | `art_` | `art_OPbgvF9x` |
| Workspace | `ws_` | `ws_h7Ld...` |
| Attachment | `att_` | `att_qWeR...` |
| AgentRun | `run_` | `run_xT9m...` |
| ToolInvocation | `tinv_` | `tinv_xT9m...` |
| ContextSummary | `ctx_` | `ctx_mN4p...` |
| AgentSkill | `sk_` | `sk_mN4p...` |
| ProjectMemory | `pm_` | `pm_mN4p...` |
| SessionRetro | `retro_` | `retro_mN4p...` |
| CronJob | `cj_` | `cj_mN4p...` |
| WebhookSubscription | `wh_` | `wh_mN4p...` |
| WebhookEvent | `we_` | `we_mN4p...` |
| ReviewCycle | `rc_` | `rc_mN4p...` |
| Profile | `pf_` | `pf_mN4p...` |
| NotificationChannel | `nc_` | `nc_mN4p...` |
| ProjectCheckpoint | `pchk_` | `pchk_mN4p...` |
| ProjectRecoveryDecision | `prdv_` | `prdv_mN4p...` |
| ProjectReleaseManifest | `prlm_` | `prlm_mN4p...` |
| ArtifactProvenance | `aprv_` | `aprv_mN4p...` |
| ToolCall (内存中) | `call_` | `call_aBc...` |
| AppSettings | `'singleton'` | 不用 nanoid，固定字面量 |

ID 生成器统一在 `src/server/ids.ts`，nanoid 长度 12，URL-safe alphabet。`app_settings.id` 不走 nanoid，由 `settings-service.SINGLETON_ID` 直接写入。
