# AgentHub 开物函数级项目分析报告

生成时间：2026-07-22T15:57:53.655Z

## 结论

本报告由当前工作区源码自动扫描生成，覆盖 TypeScript/TSX 源码中的具名函数、箭头函数、类和方法。函数级明细见同目录：

- `function-index.jsonl`：逐函数结构化索引，适合检索、脚本处理和增量审查。
- `function-index.csv`：逐函数表格索引，适合用 Excel/Obsidian/数据库查看。

## 扫描范围

- 扫描源码文件：1130
- `src/**` 文件：1051
- 函数/类/方法条目：4194
- 导出条目：1638
- Next.js API route handler：330

忽略目录：.git, .next, coverage, dist-electron, node_modules, release, test-results

## 项目架构判断

AgentHub 当前是本地多 Agent 协作平台，主干是五层架构：

1. L5 UI：`src/app/**`、`src/components/**`，负责工作台、聊天、Artifact、审批、管理面。
2. L4 State + Transport：`src/stores/**` 和 SSE client，把 `StreamEvent` 投影到 Zustand store。
3. L3 Application Services：`src/server/**`，负责 run 生命周期、会话、工具、项目、审计和调度。
4. L2 Adapters：`src/server/adapters/**`，把 Claude Code、Codex、Custom provider 输出翻译为统一事件。
5. L1 Persistence：`src/db/**`，以 Drizzle + SQLite 保存实体、事件、审计和版本化能力状态。

## 当前项目状态

### 版本与技术栈

| item | state |
| --- | --- |
| package | bytedance-agenthub@9.0.0 |
| license/private | AGPL-3.0-only / private=true |
| Node / pnpm | >=22.0.0 <25.0.0 / >=10.0.0 |
| Next / React | 16.2.6 / 19.2.4 |
| Electron / TypeScript | 43.1.1 / ^5.9.3 |
| Drizzle ORM | ^0.45.2 |

### Git 工作区

| item | state |
| --- | --- |
| branch | ## develop/v9...origin/develop/v9 [ahead 40] |
| HEAD | 11505b33 · feat: add graph runtime gate projection |
| commit time | 2026-07-22 23:48:52 +0800 |
| worktree | 9 dirty entries (2 modified, 7 untracked) |

### V9 发布治理

| item | state |
| --- | --- |
| Release line | V9 RC |
| Control surface | `develop/v9` |
| RC tag target | `v9.0.0-rc.1` |
| RC readiness review | APPROVED |
| RC activation / release preparation | IN PROGRESS |
| RC / GA execution | RC OBSERVATION COMPLETE |
| GA sign-off | NOT STARTED |
| GA tag | NONE |

### 活跃 OpenSpec 变更

| change | tasks |
| --- | --- |
| add-agent-create-wizard | 18/18 |
| add-autopilot-action-gate | 7/7 |
| add-autopilot-approval-write-gate | 7/7 |
| add-autopilot-recovery-execution-gate | 8/8 |
| add-autopilot-triage-projection | 7/7 |
| add-commercialization | 7/12 |
| add-continuous-compliance | 0/18 |
| add-customer-validation-network-operations | 30/33 |
| add-deterministic-deploy-command | 7/7 |
| add-diagram-artifacts | 6/6 |
| add-dispatch-harness-loop | 7/7 |
| add-enterprise-digital-twin | 8/9 |
| add-federated-capability-supply-chain | 19/19 |
| add-federated-execution-evidence-exchange | 8/21 |
| add-federated-partner-capability-directory | 13/13 |
| add-federated-usage-metering-cost-attribution | 13/13 |
| add-federation-partner-onboarding | 7/13 |
| add-graph-runtime-gate-projection | 8/8 |
| add-human-agent-workspace | 12/20 |
| add-industry-packs | 10/15 |
| add-openai-compatible-custom-provider | 8/8 |
| add-organizational-memory-fabric | 0/7 |
| add-partner-settlement-reputation-renewal | 35/36 |
| add-runner-scheduler-projection | 7/7 |
| add-skill-evolution | 9/14 |
| add-task-contract-artifact-handoff | 8/8 |
| add-v8-rc-ga-hardening | 31/31 |
| add-v9-rc-ga-hardening | 10/31 |
| enhance-ppt-design-dsl | 23/23 |
| extend-capability-trust-assurance | 6/12 |
| fix-orchestrator-dependency-scheduling | 8/8 |
| harden-orchestrator-evidence-gates | 8/8 |
| stabilize-sqlite-abi-scripts | 7/7 |
| ui-refresh-react-bits | 15/15 |

### 最近更新文档

| file | updated | bytes |
| --- | --- | --- |
| docs/nuwa-skill-integration.md | 2026-07-18T16:53:27.721Z | 5130 |
| docs/design-analysis-report.md | 2026-07-18T09:52:55.484Z | 19290 |
| docs/projects-analysis-report.md | 2026-07-18T09:43:58.942Z | 6312 |
| docs/quick-start.md | 2026-07-18T01:31:54.387Z | 9079 |
| docs/v4-rollback-guide.md | 2026-07-18T01:27:27.959Z | 6577 |
| docs/paac-helm-chart-operator.md | 2026-07-11T11:28:53.318Z | 3217 |
| docs/paac-diff-ledger.md | 2026-07-11T11:27:10.144Z | 15722 |
| docs/paac-helm-chart-gate.md | 2026-07-11T11:25:22.574Z | 2149 |
| docs/paac-helm-chart.md | 2026-07-11T11:20:40.176Z | 1329 |
| docs/AI-COLLABORATION.md | 2026-07-09T16:13:35.061Z | 14518 |

### 当前未提交/未跟踪条目

| entry |
| --- |
|  M docs/kaiwu-analysis/agenthub-optimization-roadmap.html |
|  M src/server/agent-runner-prompts.ts |
| ?? docs/kaiwu-analysis/function-analysis-report.html |
| ?? docs/kaiwu-analysis/function-analysis-report.md |
| ?? docs/kaiwu-analysis/function-index.csv |
| ?? docs/kaiwu-analysis/function-index.jsonl |
| ?? docs/nuwa-skill-integration.md |
| ?? scripts/generate-kaiwu-function-analysis.mjs |
| ?? scripts/next-dev-manager.mjs |

## 函数分布

| area | count |
| --- | --- |
| server-service | 1670 |
| react-ui | 541 |
| api-route | 514 |
| app-page | 432 |
| v8-domain | 194 |
| v9-domain | 142 |
| other | 141 |
| test | 118 |
| adapter | 109 |
| mobile | 97 |
| tool | 84 |
| shared-contract | 62 |
| persistence | 44 |
| client-state | 36 |
| desktop | 5 |
| script | 5 |

## 函数密度最高文件

| file | count |
| --- | --- |
| src/lib/api.ts | 70 |
| src/server/agent-runner-execution.ts | 49 |
| src/app/management/page.tsx | 46 |
| src/server/v8/compliance/compliance-service.ts | 44 |
| src/components/artifact-preview-panel.tsx | 42 |
| src/server/v8/federation/federation-service.ts | 42 |
| src/components/settings-dialog.tsx | 39 |
| src/server/dispatch-plan.ts | 39 |
| src/components/message-parts.tsx | 36 |
| src/server/deployment-service.ts | 36 |
| src/server/ids.ts | 36 |
| src/stores/app-store.ts | 32 |
| apps/mobile/src/screens/ConversationsScreen.tsx | 30 |
| src/app/v8/v8-write-panels.tsx | 30 |
| src/components/message-input.tsx | 30 |
| src/server/adapters/codex-adapter.ts | 30 |
| src/server/v9/federated-execution/federated-execution-service.ts | 29 |
| src/server/conversation-service.ts | 28 |
| src/server/v6-control-plane.ts | 26 |
| src/server/v8/industry-packs/industry-pack-service.ts | 26 |
| src/server/mcp-oauth.ts | 23 |
| src/server/task-result-report.ts | 23 |
| src/server/v8/simulation/simulation-service.ts | 23 |
| src/server/pending-handoff-service.ts | 22 |
| src/server/tools/fds-sim.ts | 22 |
| src/server/workspace-utils.ts | 22 |
| src/components/paac/page-helpers.tsx | 21 |
| src/server/adapters/claude-code-adapter.ts | 21 |
| src/server/agent-runner.ts | 21 |
| src/server/artifact-content.ts | 21 |

## 函数职责族谱

- API route handler：处理 HTTP 请求、解析参数、调用 service、返回 JSON 或 stream。
- React component/hook：渲染页面与面板，派生客户端状态，封装交互。
- Service function：承载业务状态机、DB 事务、查询、创建、更新、审计写入。
- Adapter function：构建 SDK 输入、桥接 MCP/工具、翻译 provider event 为 `StreamEvent`。
- Tool function：定义工具 schema、执行工具 handler，并经 `tool-gateway` 写入调用 ledger。
- Security/workspace helper：执行路径归一化、allowlist、symlink 防逃逸、命令黑名单判断。
- V8/V9 domain function：支撑版本化商业化、联邦、成本边界、目录和执行快照等实验/产品化 surface。
- Test helper：构造隔离 DB、route request、fixture 和断言辅助。

## 关键契约

- `StreamEvent` 是唯一实时更新协议。
- `Message.parts[]` 是消息内容事实源，不能退回 markdown 字符串拼接。
- `Artifact` 独立于 message，版本编辑应 append-only。
- Adapter 不应直接越层写 UI；工具执行必须进入 `tool-gateway`。
- 文件和命令副作用必须经过 workspace 沙箱、allowlist、审批和黑名单。
- Orchestrator 是普通 Agent 的特殊配置，不应另建平行运行路径。

## 代表性导出函数索引

> 完整逐函数索引见 `function-index.jsonl` 和 `function-index.csv`。下面只列前 120 个导出条目作为报告正文预览。

| file | name | area | purpose |
| --- | --- | --- | --- |
| apps/mobile/src/api/client.ts:23 | createMobileApiClient | mobile | 创建并初始化 mobileApiClient。 |
| apps/mobile/src/App.tsx:27 | App | mobile | 渲染或定义 App UI/组件/类。 |
| apps/mobile/src/lib/avatar.tsx:4 | hashTone | mobile | Shared avatar helpers + badge. Conversation list rows and message rows derive their initials and tone color from the same logic so avatars stay consistent. |
| apps/mobile/src/lib/avatar.tsx:12 | avatarInitials | mobile | 执行 mobile 模块内的 avatarInitials 逻辑；需结合所在文件上下文理解。 |
| apps/mobile/src/lib/avatar.tsx:27 | conversationAvatarLabel | mobile | 执行 mobile 模块内的 conversationAvatarLabel 逻辑；需结合所在文件上下文理解。 |
| apps/mobile/src/lib/avatar.tsx:31 | AvatarBadge | mobile | 渲染或定义 AvatarBadge UI/组件/类。 |
| apps/mobile/src/lib/diff.ts:14 | computeLineDiff | mobile | LCS-based line diff. Falls back to "all removed + all added" for very large inputs. |
| apps/mobile/src/lib/diff.ts:57 | classifyHunkLine | mobile | Classify a unified-diff hunk line by its leading character. |
| apps/mobile/src/lib/diff.ts:64 | diffSign | mobile | Leading sign shown for a diff line, keeping +/-/space alignment. |
| apps/mobile/src/lib/format.ts:3 | formatTime | mobile | Shared time formatting. Centralized so every screen renders timestamps identically. |
| apps/mobile/src/lib/format.ts:13 | formatRelative | mobile | Human "x 秒/分钟/小时前" for the sync caption; falls back to absolute time past a day. |
| apps/mobile/src/lib/usePullToRefresh.ts:4 | usePullToRefresh | mobile | Trigger onRefresh when the user pulls down past a threshold while scrolled to the top. |
| apps/mobile/src/screens/ApprovalsScreen.tsx:11 | ApprovalsScreen | mobile | 渲染或定义 ApprovalsScreen UI/组件/类。 |
| apps/mobile/src/screens/ArtifactPreviewSheet.tsx:11 | ArtifactPreviewSheet | mobile | 渲染或定义 ArtifactPreviewSheet UI/组件/类。 |
| apps/mobile/src/screens/ConversationRow.tsx:8 | ConversationRow | mobile | A single conversation list row — shared by the Status dashboard and the conversation list. |
| apps/mobile/src/screens/ConversationsScreen.tsx:41 | ConversationsScreen | mobile | 渲染或定义 ConversationsScreen UI/组件/类。 |
| apps/mobile/src/screens/DiffView.tsx:4 | DiffView | mobile | Renders pre-computed diff lines with +/- coloring. Shared by approvals and diff artifacts. |
| apps/mobile/src/screens/ProjectTasksScreen.tsx:30 | ProjectTasksScreen | mobile | 渲染或定义 ProjectTasksScreen UI/组件/类。 |
| apps/mobile/src/screens/SettingsScreen.tsx:5 | SettingsScreen | mobile | 渲染或定义 SettingsScreen UI/组件/类。 |
| apps/mobile/src/screens/StatusScreen.tsx:7 | StatusScreen | mobile | 渲染或定义 StatusScreen UI/组件/类。 |
| apps/mobile/src/storage/connection.ts:12 | loadConnection | mobile | 执行 mobile 模块内的 loadConnection 逻辑；需结合所在文件上下文理解。 |
| apps/mobile/src/storage/connection.ts:26 | saveConnection | mobile | 执行 mobile 模块内的 saveConnection 逻辑；需结合所在文件上下文理解。 |
| apps/mobile/src/storage/connection.ts:30 | loadRecentHosts | mobile | 执行 mobile 模块内的 loadRecentHosts 逻辑；需结合所在文件上下文理解。 |
| apps/mobile/src/storage/connection.ts:42 | rememberRecentHost | mobile | 执行 mobile 模块内的 rememberRecentHost 逻辑；需结合所在文件上下文理解。 |
| e2e/global-setup.ts:17 | globalSetup | test | E2E 全局准备：建一个隔离的测试库（不碰真实 .agenthub-data）， 自动建表 + seed 内置 agent，并插入一个 mock adapter 测试 agent。 mock agent 只能直接写 DB —— 创建 agent 的 API（zod）禁止 adapter_name='mock'。 |
| e2e/global-teardown.ts:6 | globalTeardown | test | 执行 test 模块内的 globalTeardown 逻辑；需结合所在文件上下文理解。 |
| e2e/v7-release-surface.shared.ts:15 | seedV7RuntimeSurface | test | 执行 test 模块内的 seedV7RuntimeSurface 逻辑；需结合所在文件上下文理解。 |
| electron/paths.ts:10 | setupDataDir | desktop | 在 Electron main 启动早期注入 `AGENTHUB_DATA_DIR`，决定 SQLite DB 与 workspace 文件的位置。后续 `src/db/client.ts` 与 `src/server/conversation-service.ts` 读这个 env。 详见 Spec 12 §5。 |
| electron/server-bootstrap.ts:14 | startEmbeddedServer | desktop | In-process 启动 Next.js standalone server。详见 Spec 12 §4.3。 - 仅在打包后（`app.isPackaged`）使用；dev 模式跳过这里，main 直接 loadURL localhost:3000 - PORT 走系统分配的空闲端口，避免与 3000 / 用户已开端口冲突 |
| packages/sdk/src/agent.ts:72 | defineAgent | other | Define a reusable AI agent with typed tools and system prompt. @example ```ts |
| packages/sdk/src/test-harness.ts:52 | createTestHarness | other | Create a lightweight test harness that simulates agent execution *without* starting a full AgentHub stack. The harness runs the agent's system prompt alongside the provided |
| packages/sdk/src/tool.ts:49 | defineTool | other | Declare a typed tool with automatic JSON Schema generation. @example ```ts |
| src/app/agentops/graphs/page.tsx:28 | AgentOpsGraphsPage | app-page | 渲染或定义 AgentOpsGraphsPage UI/组件/类。 |
| src/app/api/agent-skills/_shared.ts:8 | parseAgentSkillContext | api-route | 解析 agentSkillContext 输入。 |
| src/app/api/agent-skills/_shared.ts:16 | requireAgentSkillMutable | api-route | 执行 api-route 模块内的 requireAgentSkillMutable 逻辑；需结合所在文件上下文理解。 |
| src/app/api/agent-skills/import/route.ts:32 | POST | api-route | 处理 POST 请求，作为 src/app/api/agent-skills/import/route.ts 的 Next.js route handler。 |
| src/app/api/agent-skills/import/validate/route.ts:23 | POST | api-route | 处理 POST 请求，作为 src/app/api/agent-skills/import/validate/route.ts 的 Next.js route handler。 |
| src/app/api/agent-skills/route.ts:9 | GET | api-route | 处理 GET 请求，作为 src/app/api/agent-skills/route.ts 的 Next.js route handler。 |
| src/app/api/agent-skills/route.ts:64 | POST | api-route | 处理 POST 请求，作为 src/app/api/agent-skills/route.ts 的 Next.js route handler。 |
| src/app/api/agent-skills/route.ts:88 | PATCH | api-route | 处理 PATCH 请求，作为 src/app/api/agent-skills/route.ts 的 Next.js route handler。 |
| src/app/api/agent-skills/route.ts:113 | DELETE | api-route | 处理 DELETE 请求，作为 src/app/api/agent-skills/route.ts 的 Next.js route handler。 |
| src/app/api/agentops/graphs/route.ts:7 | GET | api-route | 处理 GET 请求，作为 src/app/api/agentops/graphs/route.ts 的 Next.js route handler。 |
| src/app/api/agents/[id]/export/route.ts:9 | GET | api-route | 处理 GET 请求，作为 src/app/api/agents/[id]/export/route.ts 的 Next.js route handler。 |
| src/app/api/agents/[id]/route.ts:33 | PATCH | api-route | 处理 PATCH 请求，作为 src/app/api/agents/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/agents/[id]/route.ts:58 | DELETE | api-route | 处理 DELETE 请求，作为 src/app/api/agents/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/agents/draft/route.ts:6 | POST | api-route | 处理 POST 请求，作为 src/app/api/agents/draft/route.ts 的 Next.js route handler。 |
| src/app/api/agents/import/route.ts:5 | POST | api-route | 处理 POST 请求，作为 src/app/api/agents/import/route.ts 的 Next.js route handler。 |
| src/app/api/agents/route.ts:6 | GET | api-route | 处理 GET 请求，作为 src/app/api/agents/route.ts 的 Next.js route handler。 |
| src/app/api/agents/route.ts:37 | POST | api-route | 处理 POST 请求，作为 src/app/api/agents/route.ts 的 Next.js route handler。 |
| src/app/api/artifacts/[id]/export/route.ts:26 | GET | api-route | GET /api/artifacts/:id/export —— 产物一键导出。 按 type 分发： - web_app  → ZIP 含所有源码文件，文件名 `<title>-v<version>.zip` |
| src/app/api/artifacts/[id]/preview/route.ts:12 | GET | api-route | 处理 GET 请求，作为 src/app/api/artifacts/[id]/preview/route.ts 的 Next.js route handler。 |
| src/app/api/artifacts/[id]/route.ts:11 | GET | api-route | 处理 GET 请求，作为 src/app/api/artifacts/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/artifacts/[id]/route.ts:22 | DELETE | api-route | 处理 DELETE 请求，作为 src/app/api/artifacts/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/artifacts/[id]/versions/route.ts:18 | GET | api-route | GET /api/artifacts/:id/versions 返回该 artifact 所在的版本链 —— 从最远祖先 root 开始 BFS 收集所有后代，按 version 升序。 当前 artifact 也包含在内。 |
| src/app/api/artifacts/[id]/versions/route.ts:72 | POST | api-route | POST /api/artifacts/:id/versions 用户在产物面板编辑后「提交为新版本」。以 :id 为父创建 version+1 的新产物行,返回新行。 内容经 createArtifactVersion → buildArtifactContent 校验(与 write_artifact 同一来源)。 |
| src/app/api/artifacts/route.ts:5 | GET | api-route | 处理 GET 请求，作为 src/app/api/artifacts/route.ts 的 Next.js route handler。 |
| src/app/api/attachments/[id]/route.ts:20 | GET | api-route | GET → 下载（或在浏览器内嵌预览，按 mimeType inline） DELETE → 从文件库移除 |
| src/app/api/attachments/[id]/route.ts:49 | DELETE | api-route | 处理 DELETE 请求，作为 src/app/api/attachments/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/audit-events/[id]/route.ts:8 | GET | api-route | 处理 GET 请求，作为 src/app/api/audit-events/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/audit-events/route.ts:16 | GET | api-route | 处理 GET 请求，作为 src/app/api/audit-events/route.ts 的 Next.js route handler。 |
| src/app/api/autopilot/actions/route.ts:7 | GET | api-route | 处理 GET 请求，作为 src/app/api/autopilot/actions/route.ts 的 Next.js route handler。 |
| src/app/api/autopilot/approvals/route.ts:18 | GET | api-route | 处理 GET 请求，作为 src/app/api/autopilot/approvals/route.ts 的 Next.js route handler。 |
| src/app/api/autopilot/approvals/route.ts:23 | POST | api-route | 处理 POST 请求，作为 src/app/api/autopilot/approvals/route.ts 的 Next.js route handler。 |
| src/app/api/autopilot/recovery-executions/route.ts:19 | GET | api-route | 处理 GET 请求，作为 src/app/api/autopilot/recovery-executions/route.ts 的 Next.js route handler。 |
| src/app/api/autopilot/recovery-executions/route.ts:24 | POST | api-route | 处理 POST 请求，作为 src/app/api/autopilot/recovery-executions/route.ts 的 Next.js route handler。 |
| src/app/api/autopilot/route.ts:5 | GET | api-route | 处理 GET 请求，作为 src/app/api/autopilot/route.ts 的 Next.js route handler。 |
| src/app/api/billing/budgets/route.ts:68 | GET | api-route | 处理 GET 请求，作为 src/app/api/billing/budgets/route.ts 的 Next.js route handler。 |
| src/app/api/billing/budgets/route.ts:74 | POST | api-route | 处理 POST 请求，作为 src/app/api/billing/budgets/route.ts 的 Next.js route handler。 |
| src/app/api/billing/budgets/route.ts:87 | PATCH | api-route | 处理 PATCH 请求，作为 src/app/api/billing/budgets/route.ts 的 Next.js route handler。 |
| src/app/api/billing/costs/route.ts:12 | GET | api-route | 处理 GET 请求，作为 src/app/api/billing/costs/route.ts 的 Next.js route handler。 |
| src/app/api/cloud/quota/route.ts:14 | GET | api-route | // Query params: tenantId (required), resource (optional — returns all if omitted) |
| src/app/api/cloud/quota/route.ts:53 | POST | api-route | // POST /api/cloud/quota — set (create or update) a quota for a tenant/resource pair |
| src/app/api/cloud/tenants/route.ts:9 | GET | api-route | // GET /api/cloud/tenants — list all tenants |
| src/app/api/cloud/tenants/route.ts:26 | POST | api-route | // POST /api/cloud/tenants — create a new tenant |
| src/app/api/connection-hints/route.ts:8 | GET | api-route | 处理 GET 请求，作为 src/app/api/connection-hints/route.ts 的 Next.js route handler。 |
| src/app/api/console/activities/route.ts:5 | GET | api-route | 处理 GET 请求，作为 src/app/api/console/activities/route.ts 的 Next.js route handler。 |
| src/app/api/console/dashboard/route.ts:5 | GET | api-route | 处理 GET 请求，作为 src/app/api/console/dashboard/route.ts 的 Next.js route handler。 |
| src/app/api/console/health/route.ts:5 | GET | api-route | 处理 GET 请求，作为 src/app/api/console/health/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/attachments/route.ts:9 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/attachments/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/attachments/route.ts:15 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/[id]/attachments/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/compact/route.ts:9 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/[id]/compact/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/deploy/route.ts:19 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/deploy/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/deploy/route.ts:34 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/[id]/deploy/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/fs/listdir/route.ts:16 | GET | api-route | GET /api/conversations/:id/fs/listdir?path=<rel> 列指定路径下的条目（目录 + 文件）。path 为相对 workspace 的路径，省略 = 根目录。 返回 entries 包含目录和文件（与全局的 /api/fs/listdir 不同 —— 全局那个只为 DirPicker 用，仅列目录）。 |
| src/app/api/conversations/[id]/fs/read/route.ts:10 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/fs/read/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/fs/write/route.ts:16 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/[id]/fs/write/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/messages/route.ts:28 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/messages/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/messages/route.ts:38 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/[id]/messages/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/messages/route.ts:69 | DELETE | api-route | 处理 DELETE 请求，作为 src/app/api/conversations/[id]/messages/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/pending-bash-commands/[commandId]/route.ts:14 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/[id]/pending-bash-commands/[commandId]/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/pending-bash-commands/route.ts:9 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/pending-bash-commands/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/pending-dispatch-plans/[planId]/route.ts:28 | POST | api-route | POST /api/conversations/:id/pending-dispatch-plans/:planId |
| src/app/api/conversations/[id]/pending-dispatch-plans/route.ts:10 | GET | api-route | GET /api/conversations/:id/pending-dispatch-plans |
| src/app/api/conversations/[id]/pending-handoffs/[handoffId]/route.ts:27 | PATCH | api-route | 处理 PATCH 请求，作为 src/app/api/conversations/[id]/pending-handoffs/[handoffId]/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/pending-handoffs/route.ts:10 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/pending-handoffs/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/pending-mcp-tool-approvals/[approvalId]/route.ts:17 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/[id]/pending-mcp-tool-approvals/[approvalId]/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/pending-mcp-tool-approvals/route.ts:9 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/pending-mcp-tool-approvals/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/pending-questions/[qid]/route.ts:21 | POST | api-route | POST /api/conversations/:id/pending-questions/:qid  body { answers } —— 提交答案。 |
| src/app/api/conversations/[id]/pending-questions/route.ts:10 | GET | api-route | GET /api/conversations/:id/pending-questions —— 列出该会话当前等用户回答的 ask_user。 |
| src/app/api/conversations/[id]/pending-writes/[pwId]/route.ts:15 | POST | api-route | POST /api/conversations/:id/pending-writes/:pwId  body { action } —— 应用或拒绝一个 pending fs_write。 |
| src/app/api/conversations/[id]/pending-writes/route.ts:10 | GET | api-route | GET /api/conversations/:id/pending-writes —— 列出当前等审批的 fs_write（用于前端刷新页面恢复）。 |
| src/app/api/conversations/[id]/regenerate/route.ts:14 | POST | api-route | POST /api/conversations/:id/regenerate 删除最后一条 user 之后的所有 agent message + run + artifact_ref， 然后以同一条 user 消息为触发重起 AgentRunner。 |
| src/app/api/conversations/[id]/route.ts:18 | DELETE | api-route | 处理 DELETE 请求，作为 src/app/api/conversations/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/route.ts:54 | PATCH | api-route | 处理 PATCH 请求，作为 src/app/api/conversations/[id]/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/[id]/task-events/route.ts:10 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/[id]/task-events/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/route.ts:17 | GET | api-route | 处理 GET 请求，作为 src/app/api/conversations/route.ts 的 Next.js route handler。 |
| src/app/api/conversations/route.ts:22 | POST | api-route | 处理 POST 请求，作为 src/app/api/conversations/route.ts 的 Next.js route handler。 |
| src/app/api/cron-jobs/[id]/route.ts:23 | PATCH | api-route | PATCH /api/cron-jobs/:id — Update a cron job |
| src/app/api/cron-jobs/[id]/route.ts:51 | DELETE | api-route | DELETE /api/cron-jobs/:id — Delete a cron job |
| src/app/api/cron-jobs/[id]/run/route.ts:10 | POST | api-route | POST /api/cron-jobs/:id/run — Manually trigger a cron job |
| src/app/api/cron-jobs/route.ts:9 | GET | api-route | GET /api/cron-jobs — List all cron jobs, newest first |
| src/app/api/cron-jobs/route.ts:33 | POST | api-route | POST /api/cron-jobs — Create a new cron job |
| src/app/api/deployments/[id]/download/[kind]/route.ts:15 | GET | api-route | 处理 GET 请求，作为 src/app/api/deployments/[id]/download/[kind]/route.ts 的 Next.js route handler。 |
| src/app/api/feedback/route.ts:24 | POST | api-route | POST /api/feedback — 提交反馈 Body: { type: FeedbackType, description: string, logs?: string\|null, screenshot?: string\|null } |
| src/app/api/feedback/route.ts:58 | GET | api-route | GET /api/feedback/metrics — 获取匿名使用指标 Returns: { totalRuns, successRate, avgApprovalWaitTimeMs, recoveryCount, |
| src/app/api/fs/listdir/route.ts:55 | GET | api-route | 处理 GET 请求，作为 src/app/api/fs/listdir/route.ts 的 Next.js route handler。 |
| src/app/api/helm-chart-deploy/route.ts:5 | GET | api-route | 处理 GET 请求，作为 src/app/api/helm-chart-deploy/route.ts 的 Next.js route handler。 |
| src/app/api/helm-chart-gate/route.ts:5 | GET | api-route | 处理 GET 请求，作为 src/app/api/helm-chart-gate/route.ts 的 Next.js route handler。 |
| src/app/api/instance/init/route.ts:11 | POST | api-route | 处理 POST 请求，作为 src/app/api/instance/init/route.ts 的 Next.js route handler。 |
| src/app/api/instances/export/route.ts:4 | POST | api-route | 处理 POST 请求，作为 src/app/api/instances/export/route.ts 的 Next.js route handler。 |

## 当前验证建议

1. 基线验证优先级：`pnpm typecheck` -> `pnpm test` -> `pnpm lint` -> 关键页面/route 浏览器验证。
2. 任何修改 `src/shared/types.ts`、`src/db/schema.ts`、`src/server/security.ts`、`src/server/workspace-utils.ts` 都应同步 specs。
3. 函数级审查应从高风险区域开始：`src/app/api/**`、`src/server/adapters/**`、`src/server/tools/**`、`src/server/workspace-utils.ts`、`src/server/security.ts`。

## 报告声明

```
╔══════════════════════════════════════════════╗
║  此报告由开物引擎 v3.26.0 自动生成           ║
║  方法: AST函数扫描 + OpenSpec契约对照        ║
║  质量: 正式生产级分析报告                    ║
║  审查: 架构 / 函数职责 / 风险边界 / 验证建议  ║
╚══════════════════════════════════════════════╝
```
