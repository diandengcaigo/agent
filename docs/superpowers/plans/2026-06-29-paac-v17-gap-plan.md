# PAAC V1.7 对照实施计划

更新时间：2026-06-29

## 说明

这份计划是把 `C:\Users\luo13\.codex\attachments\c8c5f31a-69d6-4f11-a0ca-d5cd93eb0eff\pasted-text-1.txt` 里的 PAAC V1.7 基线，和当前 `E:\bitdance-agenthub` 仓库现状逐项对照后的实施表。

当前仓库已经落地的基线，不再作为本次新增主线重复实现：

- Project / Task / Approval / Event 核心域
- `/management` Projects 面板
- 企业验收入口、delivery dossier、backup / restore、support pack
- runtime provider catalog
- freeze baseline、supply chain、compliance、observability 相关收口

这份文档只负责回答一件事：**相对 V1.7 基线，后续还需要实现什么、按什么顺序做、怎么验收。**

## 实施原则

- 先补运行内核，再补 Team OS，再补长时域和控制面，最后补证据与冻结。
- 已有骨架优先复用，不把文档上的“大而全”误当成当前实现。
- 每一项都必须能落到文件、服务、UI、门禁或证据包。

## 完整计划表

| 阶段 | 能力域 | 当前状态 | 需要实现的内容 | 主要落点 | 验收门禁 | 优先级 |
|---|---|---|---|---|---|---|
| 1 | Agent / Team 生命周期 | 已落地 Agent / Team 生命周期注册层 | 已建立 Agent Definition / Version / Instance / Team，并支持创建、替换、Drain、终止 | `src/server/agent-lifecycle-service.ts`、`src/app/api/paac/agent-lifecycle/route.ts`、`src/app/api/paac/agent-lifecycle/replace/route.ts`、`src/app/management/paac/page.tsx` | 能保留状态转移记录并完成生命周期切换 | done |
| 2 | 替换、Drain、State Transfer Bundle | 已落地热替换与接班包 | 已实现热替换、风险分级替换、接班包生成与无损继续执行 | `src/server/agent-runner-handoff.ts`、`src/app/api/paac/agent-lifecycle/replace/route.ts`、`docs/paac-vertical-slice-01.md` | 旧实例退出后，新实例可无损接管 | done |
| 3 | 动态重规划 | 已落地 plan validation / patch / impact graph | 已实现 plan validation、plan patch、impact graph、任务失效传播、补偿触发 | `src/server/dispatch-plan.ts`、`src/server/dispatch-file-writes.ts`、`src/app/api/conversations/[id]/pending-dispatch-plans/route.ts` | 计划变更能传播影响，失效任务能重算 | done |
| 4 | 共享资源仲裁 | 已落地全局资源租约与预算仲裁 | 已建立 Git worktree、DB 迁移权、浏览器会话、云资源、API 限额的租约与预算仲裁 | `src/server/shared-resource-arbitration-service.ts`、`src/app/api/paac/shared-resource-arbitration/route.ts`、`src/server/workspace-utils.ts`、`src/server/security.ts` | 跨 Agent 资源冲突可仲裁且可回收 | done |
| 5 | 独立验证 | 已落地验证独立性门禁 | 已建立验证独立性规则，避免 verifier 和被验对象共模失败 | `src/server/agent-eval-gate.ts`、`src/app/api/paac/agent-eval-gate/route.ts`、`docs/paac-agent-eval-gate.md`、`docs/paac-control-evidence.md` | 验证者必须基于独立证据源，相关性超阈值时自动降级 | done |
| 6 | 标准验收场景集 | 已落地固定场景、成本上限与恢复门禁 | 已建立固定场景、成本上限、恢复要求、硬门禁 | `src/server/paac-standard-acceptance-suite.ts`、`src/app/api/paac/standard-acceptance-suite/route.ts`、`src/server/capacity-harness.ts`、`src/server/chaos-suite.ts` | 固定场景集 100% 可复跑 | done |
| 7 | Command Center / Project Workspace | 已落地 `/management` Command Center + Project Workspace | 已把项目健康、待审批、异常运行、预算、结果放到一屏 | `src/app/management/page.tsx`、`src/components` | 一屏完成运营判断 | done |
| 8 | Agent Studio | 已落地 agent library / create dialogs / 发布链路 | 已补齐发布、Canary、回滚、废弃、版本化操作 | `src/app/management/paac/page.tsx`、`src/components/agent-library.tsx`、`src/db/builtin-agents.ts` | Agent 定义、测试、发布、回滚、废弃可操作 | done |
| 9 | Team Template / Golden Path | 已落地可实例化团队模板与工作流模板 | 已建立团队模板与工作流模板产品层 | `docs/AgentHub-v2.1-roadmap.md`、`src/db/builtin-agents.ts`、`src/app/api/paac/team-templates/route.ts`、`src/app/management/paac/page.tsx` | 可选择并实例化经过验证的模板 | done |
| 10 | Connector / Knowledge Onboarding Center | 已落地 MCP server registry + OAuth onboarding + adapter wiring | 已建立 Connector 注册、授权、知识导入、ACL 继承、失效传播 | `src/app/api/mcp-servers/route.ts`、`src/app/api/mcp-servers/[id]/route.ts`、`src/app/api/mcp-servers/[id]/oauth/start/route.ts`、`src/app/api/mcp-servers/oauth/callback/route.ts`、`src/components/settings-dialog.tsx`、`src/server/mcp-service.ts`、`src/server/mcp-oauth.ts` | Connector 数据进入有边界、有继承、有失效传播 | done |
| 11 | 企业 Admin / Ops / Metering | 已落地 usage dashboard + badge + 计量入口 | 已建立组织、运营、计量、套餐、账单、配额管理 | `src/components/usage-dashboard.tsx`、`src/components/usage-badge.tsx`、`src/components/sidebar.tsx`、`src/db/schema.ts` | 可按租户、项目、Agent、功能包计量和管控 | done |
| 12 | 扩展目录 | 已落地 runtime/provider catalog + runtime extension docs | 已建立扩展安装、签名、版本兼容、回滚、下线控制 | `src/server/runtime-provider-catalog.ts`、`src/app/api/runtime/providers/route.ts`、`docs/paac-runtime-extension-prs.md` | 扩展可控安装与可控下线 | done |
| 13 | Team Charter / Outcome Contract | 已落地 Team Charter service + API + tests + management surface + team/domain 聚合视图 | 团队级使命、授权、结果契约和退出条件已完整 | `src/server/team-domain-service.ts`、`src/app/api/projects/[id]/team-domain/route.ts`、`src/app/management/page.tsx` | 团队目标、产出、责任、退出条件可显式记录 | done |
| 14 | Readiness Gate / Capability Coverage | 已落地独立 readiness service + API + management gate + structured capability editor + team-domain startup strategy | 能力覆盖矩阵、启动策略和跨域门禁已完整 | `src/server/team-domain-service.ts`、`src/app/api/projects/[id]/team-domain/route.ts`、`src/app/management/page.tsx` | P0 能力缺失时禁止启动 | done |
| 15 | Leadership / Authority / Decision Ledger | 已落地 decision ledger service + API + management panel + status transitions + authority summary + authority tier + policy/exception + snapshot alias | 责任域建模与升级例外规则已完整 | 新增 decision ledger / authority 模块 | 高风险决策必须有责任人、证据和回滚方案 | done |
| 16 | Work Intake / Priority / Cadence | 任务系统偏执行层 | 已落地 work intake service + API + management panel + priority/cadence/status actions + snapshot alias | 统一工作入口、聚合、暂停和节奏协同已完整 | 所有工作都从统一入口进入并可排序、聚合、暂停 | done |
| 17 | Staffing / Handover / Cross-team Dependency | 有 agent 和 task，但没有组织级 staffing 模型 | 已落地 staffing service + API + management panel + backup/handover/dependency actions + snapshot alias | capacity、接班、跨团队依赖的组织模型已完整 | Bus factor、接班包、跨团队契约都可验证 | done |
| 18 | Performance / Health / Finance / Learning | 有 usage 和部分观测，但缺团队级闭环 | 已落地 project scorecard service + API + management panel + health/finance/learning summary + snapshot alias | 团队级绩效、健康、预算、止损、复盘闭环已完整 | 绩效可度量、异常可升级、预算可止损 | done |
| 19 | Context Broker / Snapshot / Compaction | 有跨 run 序列化和手动压缩，但没有正式结构 | 已落地 context broker snapshot service + API + merge preview + compaction plan + project context broker panel | `src/server/conversation-context.ts`、`src/server/context-compaction-service.ts`、`src/app/management/page.tsx` | Snapshot 可重建、可裁剪、可并发合并 | done |
| 20 | Memory Governance / Retrieval / Invalidation | 记忆更多是对话注入，不是治理系统 | 已落地 memory governance service + API + retrieval invalidation + snapshot + management panel | `src/server/conversation-context.ts`、`src/server/memory-governance-service.ts`、`src/app/management/page.tsx` | 写入、删除、过期、检索都可验证 | done |
| 21 | Durable Workflow / Lease / Heartbeat / Recovery | 没有 V1.7 级 durable workflow 权威边界 | 已落地 durable workflow service + API + lease/heartbeat/recovery + snapshot + management panel | `src/server/agent-runner-runtime.ts`、`src/server/agent-runner-runtime-persistence.ts`、`src/app/management/page.tsx` | 工作流可重放、可恢复、可续跑 | done |
| 22 | Side Effects / Outbox / Compensation | 已落地 side effect ledger service + API，fs_write / bash 已接入记账与补偿 + snapshot alias | 已建立幂等、副作用对账、补偿、部分失败恢复 + management panel | `src/server/side-effect-ledger-service.ts`、`src/server/tools/*`、`src/app/api/conversations/[id]/side-effects/route.ts`、`src/app/management/page.tsx` | 副作用可对账、可补偿、可恢复 | done |
| 23 | Workflow Migration / Hot Swap | 已落地 workflow migration service + API，能生成 state transfer bundle 并应用到目标 run | 已建立工作流版本迁移与 Agent 热替换 + management panel | `src/server/workflow-migration-service.ts`、`src/app/api/conversations/[id]/workflow-migrations/route.ts`、`src/app/management/page.tsx` | 新旧版本可平滑切换 | done |
| 24 | Long-horizon Ops / Stop Condition | 已落地 long-horizon ops summary + API + management panel + 运行手册 + snapshot alias | 已建立长时域运行后的自动整理和停止条件 | `src/server/long-horizon-ops.ts`、`src/app/api/paac/long-horizon-ops/route.ts`、`src/app/management/paac/page.tsx`、`docs/runbooks/paac-long-horizon-ops.md` | 运行数天/数周后仍可持续、可终止、可清理 | done |
| 25 | Intent Ledger / Goal Graph / Drift | 已落地 goal ledger service + API + management panel + tests + snapshot alias | 已建立目标图、漂移检测、目标改写 | `src/server/goal-ledger-service.ts`、`src/app/api/projects/[id]/goal-ledger/route.ts`、`src/app/management/page.tsx` | 目标漂移能检测、能回溯、能改写 | done |
| 26 | Canonical World State / Reconciliation | 已落地 world state service + API + management panel + tests + snapshot alias | 已建立 Desired / Observed / Drifted 三态对账 | `src/server/world-state-service.ts`、`src/app/api/projects/[id]/world-state/route.ts`、`src/app/management/page.tsx` | 世界状态可持续对账 | done |
| 27 | Workflow Ownership / Leader Election / Anti-split-brain | 已落地 workflow ownership service + API + management panel + tests + snapshot alias | 已建立控制面主从、epoch、fencing | `src/server/workflow-ownership-service.ts`、`src/app/api/projects/[id]/workflow-ownership/route.ts`、`src/app/management/page.tsx` | 网络分区下不发生双写或双调度 | done |
| 28 | Global Admission / Capacity / Fair Scheduling | 已落地 global admission service + API + PAAC panel + tests + snapshot alias | 已建立跨团队、跨项目公平调度 | `src/server/global-admission-service.ts`、`src/app/api/paac/global-admission/route.ts`、`src/app/management/paac/page.tsx` | 全局调度可验证、可限流、可抢占 | done |
| 29 | Epistemic Ledger / Unknown Registry / Calibration | 已落地 epistemic ledger service + API + management panel + tests + snapshot alias | 已建立置信度、假设、未知项、校准跟踪 | `src/server/epistemic-ledger-service.ts`、`src/app/api/projects/[id]/epistemic-ledger/route.ts`、`src/app/management/page.tsx` | 置信度、假设、未知项、弃权可追踪 | done |
| 30 | Evidence Acquisition / Info Gain | 已落地 evidence planner service + API + management panel + tests + snapshot alias | 已建立主动求证计划和证据增益策略 | `src/server/evidence-planner-service.ts`、`src/app/api/projects/[id]/evidence-planner/route.ts`、`src/app/management/page.tsx` | 关键不确定性会自动转成求证动作 | done |
| 31 | Workload Identity / Signed Envelope / Anti-Replay | 本地身份和权限已在做，但没有信封层 | 建立消息签名、防重放、短期身份 | `src/server/security.ts`、`src/server/workload-identity-service.ts`、`src/app/api/projects/[id]/workload-identity/route.ts`、`src/app/api/projects/[id]/workload-identity/verify/route.ts` | 身份、签名、防重放都能验证 | done |
| 32 | Capability Router / Fallback | 有 adapter 选择，但没有正式路由与降级层 | 建立能力路由、健康状态、预算驱动的 fallback | `src/server/adapters/registry.ts`、`src/server/adapters/registry.test.ts` | 路由可按能力 / 预算 / 健康切换 | done |
| 33 | Human Attention Budget / Escalation | 审批和问答是点状的 | 建立注意力预算、聚合、去重、升级 | `src/components/chat-panel.tsx`、`src/components/attention-budget.tsx`、`src/components/attention-budget.test.ts` | 需要人介入时能聚合并升级 | done |
| 34 | Service Catalog / Cross-team Contracts | 项目/任务/审批还不是跨团队能力契约 | 建立跨 Team 服务目录与契约 | `docs/paac-service-catalog.md`、`src/server/service-catalog-service.ts`、`src/app/api/projects/[id]/service-catalog/route.ts`、`src/app/management/page.tsx` | 跨 Team 调用要有版本、SLO、兼容性说明 | done |
| 35 | Vertical Slices + Counterexample Suite + Mutation Tests | 有企业验收和若干 slice，但缺对抗性证据包 | 建立反例集、变异测试、独立验收、证据包 | `docs/paac-vertical-slice-01.md`、`docs/paac-control-evidence.md`、`docs/paac-counterexample-suite.md`、`docs/paac-mutation-suite.md` | 反例、变异测试、独立验收、证据包齐备 | done |
| 36 | Component Freeze / ADR / SBOM / Exit Docs | 已落地 freeze baseline、supply chain 和 exit docs | 已补齐 owner、替代品、迁移、回滚证据 | `docs/paac-freeze-baseline.md`、`docs/paac-supply-chain.md`、`docs/paac-component-exit-docs.md` | 每个 P0 组件都有 owner、替代品和退出证据 | done |

## 建议执行顺序

1. 先做 1-6，补齐 V1.7 的运行内核。
2. 再做 13-18，补齐 Team OS。
3. 然后做 19-31，补齐长时域和控制面。
4. 最后做 35-36，把证据、冻结和退出资料收口。

## 当前不纳入主线

- 完整 PostgreSQL / CloudNativePG 全栈。
- Keycloak / OpenFGA / OpenBao / SPIRE / APISIX / Argo 全栈一次性铺完。

这些属于当前边界锁里的未来扩展，不是本次计划的必须实现项。
