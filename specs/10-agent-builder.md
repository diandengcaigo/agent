# Spec 10 — 自建 Agent

> 用户在前端通过表单创建 / 编辑 Agent，不需要改代码。本 spec 定义可配置字段、Provider 支持矩阵、API key 优先级、内置 vs 自建的差异。

源文件：`src/components/create-agent-dialog.tsx`、`src/components/agent-create-wizard.tsx`、`src/components/project-agent-gap-panel.tsx`、`src/shared/agent-builder-config.ts`、`src/server/agent-draft-service.ts`、`src/server/agent-service.ts`、`src/server/project-capability-service.ts`、`src/db/seed.ts`、`src/app/api/agents/`、`src/app/api/projects/[id]/agent-gaps/`

---

## 定位

自建 Agent 默认 `adapterName='custom'`，也可以选择 `claude-code` 或 `codex` SDK adapter（详见 Spec 05）。新建入口统一为 Agent 列表顶部的「创建 Agent」按钮；点击后第一步选择「对话创建」或「详细配置」，编辑已有 Agent 时直接进入详细配置。用户配置：

- 身份：name / avatar / description / capabilities
- 行为：systemPrompt
- 模型：custom 走 modelProvider + modelId；SDK adapter 走 modelId
- 凭据：可选 apiKey / apiBaseUrl（per-agent override）
- 能力：custom 走 toolNames（勾选）+ supportsVision；SDK adapter 使用各自内置工具集
- 外部 MCP：从全局 `mcp_servers` 中显式勾选 `mcpServerIds`；默认不启用任何外部 MCP

**自建 Orchestrator 已支持，但创建态默认不直接勾选**：`isOrchestrator` 现在可通过编辑 / 导入配置写入，群聊会话在 service 层限制最多 1 个 Orchestrator。创建新 Agent 的表单仍默认按普通 agent 流程走，避免用户在尚未配好 `plan_tasks` 前误建协调者。

---

## 可配置字段

源：`src/components/create-agent-dialog.tsx`

| 字段 | 类型 | 必填 | 默认 | 备注 |
|---|---|---|---|---|
| `name` | string | ✓ | — | trim 后非空 |
| `description` | string | ✓ | — | trim 后非空，UI 一句话简介 |
| `capabilities` | string[] | — | `[]` | 用逗号 / 空格 / 中文逗号分隔，自动 split |
| `systemPrompt` | string | ✓ | Custom agent scaffold | 决定 agent 行为；创建态默认填入可编辑的 harness 模板 |
| `modelProvider` | enum | — | `'deepseek'` | 见下方 Provider 矩阵 |
| `modelId` | string | — | provider 默认 | 切换 provider 时自动重置 |
| `apiKey` | string | — | `''` | 命名 provider 留空走 env var；`openai-compatible` 必填 per-agent key |
| `apiBaseUrl` | string | — | `''` | Claude Code 可填 Anthropic 兼容 endpoint；Codex 仅可填 Codex/Responses 兼容 endpoint；Custom `openai-compatible` 必填 Chat Completions 兼容 endpoint |
| `toolNames` | string[] | — | 全栈通用预设 | 当前可勾选：`write_artifact` / `deploy_artifact` / `deploy_workspace` / `read_artifact` / `read_attachment` / `ask_user` / `fs_read` / `fs_write` / `bash` |
| `mcpServerIds` | string[] | — | `[]` | 外部 MCP server opt-in；server 在设置页登记，Agent 手动勾选 |
| `workspacePathAllowlist` | string[] | — | `[]` | 空数组表示整个 effective workspace；非空时限制 Agent 文件工具和 SDK permission bridge |
| `supportsVision` | boolean | — | `true` | 决定是否把图片 base64 注入 messages |
| `avatar` | string | — | `'🤖'` | 支持 emoji / 图片 URL / 上传图片；创建态默认值仍为 `'🤖'` |
| `isBuiltin` | boolean | — | `false` | service 写死，UI 不可改 |
| `isOrchestrator` | boolean | — | `false` | 创建态不直接暴露，编辑 / 导入时可写入 |

---

## Provider 支持矩阵

源：`src/components/create-agent-dialog.tsx:26-33`、`src/server/adapters/custom-agent-adapter.ts`

| Provider | UI label | 默认 modelId | Adapter 状态 |
|---|---|---|---|
| `deepseek` | DeepSeek | `deepseek-v4-flash` | ✅ 已接（OpenAI-compat）+ 支持 reasoning_content |
| `volcano-ark` | 火山方舟 (豆包) | `doubao-seed-2-0-lite-260428` | ✅ 已接（OpenAI-compat） |
| `openai` | OpenAI | `gpt-4o` | ✅ 已接 |
| `openai-compatible` | OpenAI-compatible | — | ✅ 已接；要求 per-agent `apiKey` + `apiBaseUrl` |
| `anthropic` | Anthropic | `claude-opus-4-7` | ✅ 已接；走 `@anthropic-ai/sdk` messages API |

**OpenAI-compat 接入说明**：DeepSeek / 火山方舟都对外暴露 OpenAI-compatible Chat Completions API，所以共用 `openai` npm 包 + 改 `baseURL`。通义千问 compatible-mode、智谱、MiniMax、OpenRouter、SiliconFlow、Moonshot 等未内置 provider 应选择 `openai-compatible`，并填写该平台的 Chat Completions Base URL。详见 Spec 05 的「CustomAgentAdapter」一节。

**SDK adapter 说明**：
- `claude-code`：使用 `@anthropic-ai/claude-agent-sdk`，`toolNames=[]`，SDK 内置工具集；Review 模式通过 `canUseTool` 桥到 AgentHub 审批。
- `codex`：使用 `@openai/codex-sdk`，`toolNames=[]`，SDK 内置本地命令 / 文件变更 / MCP / 计划事件；Review 模式以 read-only sandbox 运行，Auto 模式以 workspace-write sandbox 运行；自定义 Base URL 必须支持 Codex/Responses，DeepSeek 没有 `/responses`，不能走 Codex adapter。

**用户选 Anthropic 会发生什么**：创建 / 编辑成功（DB 行写入），发送消息时走 Anthropic Messages API，支持普通文本 / 图片输入以及 tool_use 循环。

---

## API Key 优先级

```
agent.apiKey (per-agent 自定义)
       │
       ├─ 非空 → 用这个
       │
       └─ NULL / 空 → fallback 到 env var：
            deepseek    → DEEPSEEK_API_KEY
            volcano-ark → ARK_API_KEY
            openai      → OPENAI_API_KEY
            openai-compatible → 无全局 fallback，必须填 agent.apiKey
            anthropic   → ANTHROPIC_API_KEY
            codex       → CODEX_API_KEY / OPENAI_API_KEY（AgentHub 隔离 CODEX_HOME，不读 ~/.codex）
```

Custom provider 实现在 `custom-provider-client.ts` 的 `resolveCustomProviderClientConfig(provider, overrideKey, apiBaseUrl)`；SDK adapter 的 key 解析由 `agent-runner.ts:buildAdapterInput` 统一注入。

`apiBaseUrl` 不是跨 adapter 通用的“OpenAI 兼容”开关。Claude Code 的 Base URL 走 Anthropic 兼容协议；Codex 的 Base URL 走 Codex/Responses runtime；Custom `openai-compatible` 的 Base URL 才走 OpenAI Chat Completions 兼容协议。

**UI 行为**：
- 输入框默认 password 类型，旁边有「显示 / 隐藏」按钮（`create-agent-dialog.tsx:267-302`）
- 输入框下方动态显示「留空则 fallback 到 `<ENV_VAR_NAME>`」提示，跟随当前 provider 切换
- 选择 `openai-compatible` 时显示并要求填写 Base URL；API key 也必须为该 agent 单独填写
- 编辑模式回填已保存的 key（password 形式）

**安全**：
- `.env.local` 是 gitignored（CLAUDE.md §5.4）
- DB 里 api_key 是明文存的（SQLite 本地文件 + 单用户场景；如果未来 multi-user 需要加密）
- 前端 GET /api/agents 当前**会返回 apiKey 字段**给 UI（用于编辑回填），不暴露给非用户场景即可

---

## 工具勾选

源：`src/shared/agent-builder-config.ts`

```typescript
const AVAILABLE_AGENT_TOOLS = ['write_artifact', 'deploy_artifact', 'deploy_workspace', 'read_artifact', 'read_attachment', 'ask_user', 'fs_read', 'fs_write', 'bash'] as const
```

UI 当前允许勾选产物、附件、workspace、生态集成等常用工具。`plan_tasks` 不在列表里 —— 因为它是 Orchestrator 专用，自建 agent 不应装备。

每个勾选项展示面向用户的中文 label + 一句权限说明 + 原始工具名（来自同文件的 `AGENT_TOOL_META`），而不是只露裸工具名。

工具区提供 4 个一键预设：

| 预设 | 工具 | 用途 |
|---|---|---|
| 全栈通用 | 全部 `AVAILABLE_AGENT_TOOLS` | 默认；既能创建 artifact，也能直接读写本地 workspace 并运行命令 |
| 本地代码 | `deploy_workspace` / `read_artifact` / `read_attachment` / `ask_user` / `fs_read` / `fs_write` / `bash` | 读取上游产物，直接在当前 workspace 初始化、修改、验证项目源码，并部署已构建静态目录 |

## 外部 MCP server 勾选

源：`src/components/create-agent-dialog.tsx` + `src/server/mcp-service.ts`

- 外部 MCP server 先在设置页全局登记，再在 Agent 表单里逐个勾选。
- 勾选结果保存到 `agents.mcp_server_ids`，与 `toolNames` 一样属于 Agent 能力配置。
- 默认 `[]`，即不启用任何外部 MCP server。
- AgentRunner 只会解析存在且 `enabled=true` 的 server rows；删除 server 时 service 会清理所有 Agent 上的悬空引用。
- Claude Code adapter 接收 stdio / SSE server；Codex adapter 当前只接收 `trust='always'` stdio server；Custom adapter 已接入 stdio / SSE MCP client，其中 SSE 使用 bounded connection pool。
- UI 必须提示外部 MCP server 在 AgentHub workspace 沙箱之外运行，这是用户显式授予的信任；设置页对 risky stdio command 要求保存前确认。SSE MCP 支持静态 headers、OAuth `client_credentials`，以及浏览器 OAuth Authorization Code + PKCE 流。
| 产物交付 | `write_artifact` / `deploy_artifact` / `deploy_workspace` / `read_artifact` / `read_attachment` / `ask_user` | PRD、设计稿、网页原型、文档等聊天内交付；也可发布已有 workspace 静态目录 |
| 审查验证 | `read_artifact` / `read_attachment` / `ask_user` / `fs_read` / `bash` | 读取产物或本地代码并运行检查，不默认写文件 |

**新增工具时**：除了在 `src/server/tools/registry.ts` 注册，还要在 `src/shared/agent-builder-config.ts` 的 `AVAILABLE_AGENT_TOOLS` 加上、并在 `AGENT_TOOL_META` 补一条文案，才能在 UI 正常勾选（详见 Spec 07 「新增工具步骤」）。

---

## 内置 Agent vs 自建 Agent

`agents.is_builtin` 列区分。差异：

| 行为 | 自建 (is_builtin=false) | 内置 (is_builtin=true) |
|---|---|---|
| 创建 | UI / API | seed 数据（`src/db/seed.ts`）+ `pnpm db:seed` |
| 编辑配置 | ✅ | ✅（早期不允许，已开放） |
| 删除 | ✅ | ❌ service 层 throw `'Built-in agents cannot be deleted'` |
| `isOrchestrator` | 写死 false | seed 可设 true |

**为什么内置可改但不可删**：用户可能想换 API key / 改 system prompt（合理需求），但内置是「应用预设角色」，删了会破坏 demo 体验。如要重置内置 agent，跑 `pnpm db:seed` 重新种子（seed 脚本是 upsert）。

---

## 创建 / 编辑流程

源：`create-agent-dialog.tsx` / `agent-create-wizard.tsx`（UI）+ `agent-draft-service.ts` / `agent-service.ts`（service）+ `app/api/agents/`（API）

### 创建

```
[用户点 + 新建 Agent]
       │
       ▼
CreateAgentDialog (open, agent=undefined)
       │
       ▼
第一步：选择创建方式
       ├─ 对话创建 → AgentCreateWizard
       │             │ 输入意图 / 可选偏好
       │             ▼
       │       POST /api/agents/draft
       │             │
       │             ▼
       │       createAgentConfigDraft: 生成 AgentConfigDraft（不落库）
       │             │
       │             ▼
       │       Review：身份 / 模型 / 工具权限 / 假设 / System Prompt
       │             ├─ 创建 → POST /api/agents
       │             └─ 编辑详细配置 → 预填详细表单
       │
       └─ 详细配置 → 直接显示原表单
       │
       │ 填表 → submit
       ▼
POST /api/agents { name, description, ..., modelProvider, modelId, apiKey?, apiBaseUrl?, mcpServerIds? }
       │
       ▼
createCustomAgent: avatar 默认回退 `'🤖'`，adapterName='custom'，isBuiltin=false，isOrchestrator 默认 false
       │
       ▼
返回 AgentRow → upsertAgent(row) 入 store
```

**对话创建约束**：
- draft 只是一份 `AgentConfigDraft`，不会直接写 `agents` 表
- 保存仍走现有 `POST /api/agents` + `createCustomAgent`
- 工具权限来自 `src/shared/agent-builder-config.ts` 中的确定性预设推断，review 页逐项展示权限说明
- 默认生成普通自建 Agent，不包含 `plan_tasks` 等 Orchestrator 专用工具
- 用户可从 review 页切到详细配置继续调整 provider / model / toolNames / systemPrompt

### 编辑

```
[用户在 sidebar / popover 点编辑]
       │
       ▼
CreateAgentDialog (open, agent=existingRow)
       │
       │ 初始化表单 useEffect 回填字段
       │ 提交 → submit
       ▼
PATCH /api/agents/:id { ...patch, adapterName?, mcpServerIds? }  // 编辑弹窗会提交当前 adapterName
       │
       ▼
updateCustomAgent: 部分更新；切到 SDK adapter 时 modelProvider=null、toolNames=[]；apiKey null 显式清空
       │
       ▼
返回 AgentRow → upsertAgent(row) 入 store
```

**重要**：apiKey 字段语义是三态：
- `undefined` → 不改
- `null` → 显式清空（fallback 到 env）
- `string` → 设值（trim 后空字符串等价 null）

---

## API 路由清单

| Method | Path | 用途 |
|---|---|---|
| `GET` | `/api/agents` | 列出全部 agent（按 is_builtin desc + created_at desc） |
| `POST` | `/api/agents/draft` | 根据用户描述生成创建草稿；只返回 `AgentConfigDraft`，不落库 |
| `GET` | `/api/agents/draft/reviews` | 列出全局手动 draft review，供 `/agents/reviews` 管理面查看、筛选和处理 |
| `POST` | `/api/agents/draft/reviews` | 为 `/agents/new` 手动 draft 创建或复用一条全局审阅事实记录；不创建 agent、不分配、不执行 |
| `POST` | `/api/agents/draft/reviews/[id]/resolve` | 批准、拒绝或取消一条全局手动 draft review |
| `POST` | `/api/agents` | 创建自建 agent |
| `PATCH` | `/api/agents/[id]` | 更新（内置也可） |
| `DELETE` | `/api/agents/[id]` | 删除（内置拒绝） |
| `GET` | `/api/agents/[id]/export` | 导出单个 agent 的 JSON 配置 |
| `POST` | `/api/agents/import` | 导入 agent JSON 配置，并做 schema 校验 |
| `GET` | `/api/projects/[id]/agent-gaps` | 从项目 ready queue 和现有 agent capability 中推导 Nuwa queue gap 候选 |
| `POST` | `/api/projects/[id]/agent-gaps/proposals` | 从一个 live queue gap 生成 reviewed draft proposal；不落库、不分配、不执行 |
| `GET` | `/api/mcp-servers` | 列出全局外部 MCP server |
| `POST` | `/api/mcp-servers` | 创建外部 MCP server |
| `PATCH` | `/api/mcp-servers/[id]` | 更新 / 启停外部 MCP server |
| `DELETE` | `/api/mcp-servers/[id]` | 删除外部 MCP server，并清理 Agent 引用 |

zod 校验 body 在每个 route 文件内。

## P3 Nuwa 创建向导

源：`src/app/agents/new/page.tsx` + `src/components/nuwa-agent-create-page.tsx`

- `/agents/new` 现在提供一个可直接打开的 Nuwa 创建向导入口，不再只依赖侧边栏里的弹窗创建。
- 页面主流程复用现有 `POST /api/agents/draft` 和 `AgentCreateWizard`：
  - 用户输入目标和补充约束
  - 服务端返回 `AgentConfigDraft`
  - 页面展示 draft 预览，允许直接创建，或切到详细配置继续收紧边界
- 详细配置没有新造第二套协议，而是复用现有 `CreateAgentDialog` 字段模型；当用户从向导切到详细编辑时，会把 draft 作为初值注入。
- 当前 `/agents/new` 仍然是 **P3 受控创建面**，它会：
  - 允许用户为当前 `AgentConfigDraft` 请求一条全局审阅事实记录
  - 把审阅事实写入 `agent_draft_reviews`，并追加 `projectId=null` 的 `audit_events` 证据
  - 要求最新全局审阅事实为 `APPROVED` 后才允许创建 `agents` 表记录
  - 创建成功后把对应全局审阅事实标记为 `EXECUTED` 并记录 created agent id
  - 把 draft 变成一个可用但未自动执行的 agent 配置
- 它不会：
  - 把全局手动 draft 强塞进 `project_approvals` 或 dummy project
  - 因为请求了 review 或批准了 review 就自动创建 agent
  - 自动把新 agent 绑定到项目任务
  - 自动从 queue gap 直接接管 ready task
  - 自动启动 runtime、runner 或任何 graph execution

## P3 全局 Draft Review 管理面

源：`src/app/agents/reviews/page.tsx` + `src/components/global-agent-draft-reviews-panel.tsx`

- `/agents/reviews` 是 `/agents/new` 全局手动 draft review 的运营管理面。
- 页面读取 `GET /api/agents/draft/reviews` 的最新全局 review，并展示：
  - 候选 agent 名称、capability、职责边界和工具范围
  - `fitScore` / `fitBand` / `fitReasons`
  - requested/resolved/executed 状态、处理人、决策原因和 created agent id
- 页面只允许 `REQUESTED` 状态执行 approve/reject；已批准、已拒绝、已执行的 review 只作为证据留存。
- 该管理面不会创建 agent、分配任务、入队或 dispatch runner；真实创建仍由 `/agents/new` 带 `draftReviewId` 进入 `POST /api/agents` 的 approved-before-create 门禁。

这条路径的定位，是把 P3 从 “有 draft API” 推进到 “用户可检查、可预览、可审阅、批准后可创建的 Nuwa 创建向导”，同时继续保持 runtime 与队列接管边界收紧。当前统一批准门禁只覆盖 `/agents/new` 的手动 draft-derived agent；通用管理弹窗、agent 编辑、导入、skill/MCP 权限审批仍是后续切片。

## 项目能力缺口到候选 Draft

源：`src/server/project-capability-service.ts` + `src/components/project-agent-gap-panel.tsx`

- `/projects/[projectId]/capabilities` 现在除了只读 Capability Index，还会显示 `Nuwa Queue Gaps`。
- queue gap 只从**未分配的 ready/running 项目任务**和**当前 agent capability 覆盖**推导，不会因为草稿任务或已分配任务误报。
- `GET /api/projects/[id]/agent-gaps` 返回 `AgentDraftRecord[]`，字段只包含：
  - `requestedCapability`
  - `proposedAgentName`
  - `roleBoundary`
  - `requiredTools`
  - `requiredMemoryScopes`
  - `fitScore`
  - `fitBand`
  - `fitReasons`
  - `approvalState`
  - `reviewApprovalId`
  - `reviewApprovalStatus`
- 页面上的 `Generate draft` 只会调用 `POST /api/projects/[id]/agent-gaps/proposals` 把 `approvalState` 推到 `draft`，表示“这是一份可审阅的候选配置”。
- 页面上的 `Request review` 会调用 `POST /api/projects/[id]/agent-gaps/reviews`，为当前 queue-gap draft 创建或复用一条 `agent_gap_review` 人工审批记录。
- `fitBand=blocked` 的候选只允许查看原因，不允许继续生成 reviewed draft proposal。
- 当前 fit scoring 是确定性的 service 规则，不依赖 LLM 二次判断；它只看任务角色、任务文本、推导出的 capability、所需工具是否仍然 bounded，以及本地实现类任务是否具备 `fs_read/fs_write/bash`。
- review gate 复用 `project_approvals` 与 append-only `project_events`；每次新建审阅请求都会追加 `agent_gap.review_requested` evidence event。
- 这个 proposal **不会**：
  - 创建 `agents` 表记录
  - 自动把 agent 绑定到任务
  - 自动进入执行队列
  - 启动任何 runner runtime

这条路径的定位，是把 P3 女娲从“泛化建议”推进到“有真实 queue context、有适配度评分、且受阻断逻辑约束的 draft 候选”，仍然停在人工审阅之前。

---

## 表单 UX 注意点

- **新建 Custom agent 预填 system prompt**：创建态默认填入一段可编辑模板，强调先判断上下文、少而准地用工具、产物走 `write_artifact`、网页完成后 `deploy_artifact`、`fs_write` / `bash` 只在 workspace 范围内必要时使用。用户可直接替换
- **Provider 切换重置 modelId**：避免 `provider=openai, modelId=deepseek-v4-flash` 这种串味；`openai-compatible` 默认 modelId 为空，强制用户填写目标平台模型名
- **API key 输入是 password 类型 + autocomplete=off**：防止浏览器把它存进 form autofill
- **错误提示就近显示**：submit 失败时在 footer 上方显示 inline red banner，不用 toast
- **打开 / 切换 agent 时 reset 表单**：用 `useEffect([open, agent])` 重置 state，避免编辑 A 后切到编辑 B 时残留 A 的输入

---

## 待补功能

- 暂无。当前配置、导入 / 导出、头像编辑、Orchestrator 约束和 Anthropic 路径都已经落地。

## 已收口

- **删除自建 agent 的二次确认**：已在 `src/components/agent-library.tsx` 中实现删除确认对话框。

---

## 与其它 spec 的关系

- Spec 01：Agent 实体字段定义
- Spec 05：CustomAgentAdapter 是自建 agent 的运行时
- Spec 07：toolNames 引用的工具系统
- Spec 08：agents 表的 `api_key` / `supports_vision` 等列
