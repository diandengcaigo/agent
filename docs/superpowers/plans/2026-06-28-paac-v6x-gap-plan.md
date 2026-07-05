# PAAC V6.0 / V6.1 与当前 AgentHub 仓库差异分析与推进计划

更新时间：2026-06-28

## 1. 目标

把下面两份基线文档的要求，和当前 `E:\bitdance-agenthub` 仓库的真实实现做一次对齐：

- `C:\Users\luo13\Downloads\PAAC_完整架构设计文档_V6.0_企业实施交付与验收完整基线.html`
- `C:\Users\luo13\Downloads\PAAC_项目最终版_V6.1_多Agent运行时目录与企业实施基线.html`

输出三件事：

1. 哪些已经完成。
2. 哪些还没有完成。
3. 未完成任务按依赖关系排序，形成后续可执行计划。

## 2. 当前仓库已落地的部分

当前仓库已经有的能力，主要集中在 AgentHub 的执行壳和 PAAC 核心项目域：

- `src/server/project-service.ts`
- `src/server/paac-task-service.ts`
- `src/server/paac-approval-service.ts`
- `src/server/paac-event-service.ts`
- `src/app/management/page.tsx`
- `docs/paac-001-project-domain.md`
- `docs/paac-002-004-task-event-approval.md`
- `docs/validation/native-multi-agent-v1-release-summary.md`
- `docs/validation/native-multi-agent-v1-acceptance.md`

这些内容已经覆盖了：

- PAAC 项目、任务、事件、审批的服务层闭环。
- `/management` 里可操作的 Projects 面板。
- 任务与审批生命周期自动写入项目事件。
- v1 provider evidence / release summary 的现有基线。
- AgentHub 当前的 native multi-agent 运行与审计能力。

## 3. 文档要求 vs 仓库现状

### 3.1 V6.0 的核心目标

V6.0 的重点不是继续扩 Agent 数量，而是把“真实可交付、可验收、可恢复、可交接”的工程基线补齐。

当前仓库与 V6.0 的对齐情况：

| 文档主题 | 文档要求 | 当前仓库状态 | 结论 |
|---|---|---|---|
| 198 V6.0 目标、边界与交付件 | 明确工程基线、交付物、边界 | 只有部分文档化，核心 PAAC 域已落地 | 部分完成 |
| 206 第一条 Enterprise Vertical Slice | SSO、租户、任务创建、批准发布、工具网关、沙箱、Artifact、Verifier 端到端闭环 | 仅有项目/任务/审批/事件和管理 UI | 未完成 |
| 214 数据迁移、备份、恢复与升级验收 | 升级链路、备份恢复验证、Canary、Rollback | 未见对应实现 | 未完成 |
| 215 Enterprise Acceptance Automation | Acceptance Runner、Evidence Bundle、自动验收 | 未见对应实现 | 未完成 |
| 217 Customer Handover 与实施交付包 | 安装、安全、运营、管理、开发、升级、验收、支持交付包 | 未见对应实现 | 未完成 |
| 218 Ownership、RACI 与代码所有权 | 责任域、CODEOWNERS 基线 | 仓库中未形成正式基线 | 未完成 |
| 219 PAAC-115 至 PAAC-156 实施 PR | Bootstrap、BOM、DB、Policy、Security、Observability、Runbooks 等一整组 PR | 只有 PAAC-001 至 PAAC-004 的核心域 | 大部分未完成 |
| 220 实施波次与 Vertical Slice 扩展顺序 | Wave 0-5 的推进顺序 | 仅有局部能力，没有完整波次执行 | 未完成 |
| 221 明确暂缓范围、风险和技术债 | 列出第一阶段不做的能力 | 文档有定义，仓库未形成任务登记机制 | 部分完成 |
| 222 V6.0 完成定义与下一步代码化门槛 | 以 issue/PR 推进真实实现 | 目前仍是“文档已定义、代码未补齐”的状态 | 未完成 |

### 3.2 V6.1 的新增目标

V6.1 继续往下补的是 runtime/provider 目录和最终冻结基线，不是重复 V6.0。

| 文档主题 | 文档要求 | 当前仓库状态 | 结论 |
|---|---|---|---|
| 237 V6.0 Vertical Slice 的 Runtime 扩展 | LangGraph / OpenAI Agents / A2A / CrewAI / AgentScope / Dify / Flowise 等 runtime provider 运行矩阵与一致性验收 | 仓库没有形成 provider catalog / conformance 体系 | 未完成 |
| 239 PAAC-157 至 PAAC-166 实施 PR | Runtime Port、Adapter、Gateway、Benchmark、最终 BOM | 未见对应 PR 结构 | 未完成 |
| 241 最终冻结规则与项目完成定义 | V6.1 作为最终 master baseline，后续靠 ADR / Component BOM / Issue / PR / Migration / Runbook / Evidence 推进 | 仓库还没有进入“冻结后只做真实实现”的状态 | 未完成 |

## 4. 未完成任务排序

下面按“先决条件优先、共享面最少、最容易形成可验收成果”的原则排序。

### 4.1 任务总览

| 序号 | 任务 | 依赖 | 主要产出 | 验收口径 |
|---|---|---|---|---|
| 1 | PAAC 差异总账 | 无 | gap registry、完成状态表 | 能按 PR / 能力追踪未完成项 |
| 2 | 完成定义与边界锁定 | 1 | 当前阶段范围说明、暂缓清单 | 能明确哪些是本阶段承诺 |
| 3 | RACI / CODEOWNERS / 责任域 | 2 | 责任域表、CODEOWNERS 草案 | 每类变更有归属人 |
| 4 | Enterprise Acceptance Automation | 2, 3 | Acceptance Runner、Evidence Bundle | 能自动判断通过/失败 |
| 5 | 第一条 Enterprise Vertical Slice | 2, 3, 4 | 端到端最小闭环 | 一条真实链路可重放 |
| 6 | 迁移 / 备份 / 恢复 / 升级验收 | 2, 4 | preflight、backup、restore、rollback | 恢复和升级可验证 |
| 7 | Customer Handover / Support Pack | 4, 6 | Handover manifest、runbook、support bundle | 客户可按文档完成交付 |
| 8 | runtime/provider catalog | 4, 5 | provider registry、conformance、fallback | runtime 切换不破坏主合同 |
| 9 | 安全 / 隔离 / 可观测性 / 供应链 | 4, 5, 6 | AuthZ、OTel、SBOM、provenance、隔离测试 | 安全与观测基线通过 |
| 10 | PAAC-157..166 runtime 扩展 PR | 8, 9 | 适配器、benchmark、最终 BOM | 各 adapter 有明确 contract |
| 11 | V6.1 冻结与收口 | 7, 8, 9, 10 | 冻结规则、最终 baseline | 后续只走 ADR / PR / evidence |

### P0 级：先补治理和范围锁定

1. 建立 PAAC 差异总账。
   - 把 `PAAC-115..156` 和 `PAAC-157..166` 拆成可跟踪任务。
   - 标记每项是“未开始 / 部分完成 / 已完成 / 明确暂缓”。
   - 这是后续所有波次的入口。

2. 固化当前仓库的完成定义。
   - 明确当前仓库已经接受的是哪些能力。
   - 明确哪些能力只是文档目标，暂时不作为当前迭代承诺。
   - 把 `README.md`、`OVERVIEW.md`、`docs/paac-002-004-task-event-approval.md` 和 release summary 同步到同一口径。

3. 建立 RACI / CODEOWNERS / 责任域映射。
   - 这不是“文档装饰”，而是后续企业级改动的审批边界。
   - 没有责任域，后面的 acceptance / runbook / support pack 都不好落地。

### P1 级：补企业交付闭环

4. 实现 Enterprise Acceptance Automation。
   - 先做 Acceptance Runner 雏形。
   - 再做 Evidence Bundle 结构。
   - 再把现有项目/任务/事件/审批数据接进去。
   - 这是 V6.0 是否真的“可验收”的核心门槛。

5. 做第一条 Enterprise Vertical Slice。
   - 从当前 PAAC 核心域出发，补一条最小端到端链路。
   - 优先顺序：身份/租户上下文 -> 项目/任务 -> 受批 Agent Release -> Tool Gateway/Sandbox -> Artifact -> Verification -> Audit。
   - 只做一条 slice，先不要扩成多个平行 runtime。

6. 补迁移、备份、恢复、升级验收。
   - 这部分必须早于大规模扩展，因为一旦数据模型和运行形态扩大，恢复成本会指数上升。
   - 要先有可重复的 preflight / backup / restore / canary / rollback 链路。

7. 补 Customer Handover 与实施交付包。
   - 安装、升级、支持、已知限制、证据包、运行手册要能直接交付。
   - 这一步是从“内部可运行”走向“可对客户交付”的分水岭。

### P2 级：补运行态和安全底座

8. 实现 runtime/provider catalog。
   - 这是 V6.1 的新增重点。
   - 先做运行合约和健康检查，再做 provider registry，再做 adapter/conformance。
   - 不要一开始就同时铺开所有外部 runtime。

9. 做安全、隔离、可观测性和供应链基线。
   - 包括 AuthZ / Policy / Secret / OTel / SBOM / Provenance / 隔离测试。
   - 这些能力是企业版的护城河，但不能抢在 acceptance 之前做成“空壳安全”。

10. 补 support bundle 和审计输出。
    - 证据、运行日志、脱敏、过期、导出格式要统一。
    - 这一步和 handover 绑定，不要单独做成孤立功能。

### P3 级：补扩展 runtime 和最终冻结

11. 补 PAAC-157..166 的 runtime 扩展 PR。
    - Runtime Port
    - LangGraph Adapter
    - OpenAI Agents SDK Adapter
    - A2A Gateway
    - CrewAI / AgentScope / MetaGPT / Dify / Flowise / LlamaIndex 适配
    - Runtime Benchmark 与最终 BOM

12. 按 V6.1 冻结规则收口。
    - 把新增能力收敛到 ADR、Component BOM、Issue、PR、Migration、Runbook、Acceptance Evidence。
    - 不再继续扩写“大而全架构”，只做真实实现和证据沉淀。

## 4.2 当前阶段的可执行拆分

下面这组任务适合直接进入后续推进，不需要再重新做大范围讨论：

1. `gap-registry`
   - 产出：`PAAC-115..166` 任务表。
   - 负责人：总调度。
   - 完成条件：每个条目都有状态、依赖和下一步动作。

2. `boundary-lock`
   - 产出：当前阶段范围说明和暂缓清单。
   - 负责人：架构/总调度。
   - 完成条件：能一眼看出“做什么”和“不做什么”。

3. `raci-baseline`
   - 产出：责任域矩阵、CODEOWNERS 草案。
   - 负责人：平台/架构。
   - 完成条件：后续所有企业级改动能映射到责任域。

4. `acceptance-runner`
   - 产出：自动验收入口、证据包结构、验收结果状态机。
   - 负责人：验证/平台。
   - 完成条件：至少能跑通一条最小验收样例。

5. `vertical-slice-01`
   - 产出：第一条端到端链路。
   - 负责人：实现/验证。
   - 完成条件：项目 -> 任务 -> 受批执行 -> 工具 -> artifact -> 审计闭环。

6. `ops-pack`
   - 产出：备份、恢复、升级、回滚、runbook、support bundle。
   - 负责人：SRE/交付。
   - 完成条件：能做一次完整演练并留证据。

7. `provider-catalog`
   - 产出：runtime registry、adapter contract、fallback 规则。
   - 负责人：架构/实现。
   - 完成条件：provider 切换不改 PAAC 主流程。

8. `freeze-baseline`
   - 产出：V6.1 冻结规则、最终 BOM、遗留技术债登记。
   - 负责人：总调度。
   - 完成条件：后续新增只走正式变更流程。

## 5. 推荐推进波次

### Wave 0：范围锁定

目标：

- 建立差异总账。
- 明确已完成、未完成、暂缓项。
- 把当前仓库状态和文档状态对齐。

验收：

- 有一份可追踪的 backlog。
- 有一份当前完成定义。
- 有一份责任域/RACI 草案。

### Wave 1：企业验收闭环

目标：

- 先做 Acceptance Runner 和 Evidence Bundle。
- 再把现有 PAAC 项目/任务/事件/审批数据纳入验收。

验收：

- 能跑最小自动验收。
- 能生成可追踪证据。
- 能判断通过/失败/缺失。

### Wave 2：第一条 Vertical Slice

目标：

- 打通从身份、租户、任务、工具到 artifact / verification 的最小链路。

验收：

- 一条端到端链路能在本地或 staging 重放。
- 审计和状态变化一致。
- 失败能恢复。

### Wave 3：运维与交付

目标：

- 补迁移、备份、恢复、升级、runbook、handover、support bundle。

验收：

- 客户可按文档安装、升级、验收。
- 支持包可导出。
- 回滚路径明确。

### Wave 4：runtime/provider 扩展

目标：

- 补 runtime provider catalog 和 adapter 生态。

验收：

- runtime 切换不影响 PAAC 主合同。
- provider 失效时有明确 fallback / unknown / reconcile 行为。

### Wave 5：冻结

目标：

- 以 V6.1 作为最终 master baseline 收口。

验收：

- 后续新增只通过 ADR / PR / migration / runbook / evidence 推进。
- 不再通过继续扩写架构文档来制造“完成感”。

## 6. 当前最该先做的 5 件事

1. 建一个 PAAC gap registry，把 `115..166` 和 `157..166` 逐项拆出来。
2. 明确当前仓库的完成边界，避免后续继续混淆“代码已落地”和“文档已定义”。
3. 先做 Acceptance Runner 雏形，让企业验收从纸面变成可执行流程。
4. 先做第一条 Vertical Slice，验证一条真实链路，而不是继续横向扩面。
5. 再补迁移/备份/恢复/交付包，把交付和回滚能力补齐。

## 7. 结论

当前仓库已经把 PAAC 的项目/任务/事件/审批核心域接到了 AgentHub 管理面板上，但和两份 HTML 的企业基线相比，差距最大的不是“再加几个 Agent”，而是下面四类能力：

- 企业验收自动化
- 交付与交接包
- 迁移/备份/恢复/升级
- runtime/provider 目录与最终冻结基线

如果按依赖关系推进，正确顺序是：

`范围锁定 -> 验收闭环 -> Vertical Slice -> 运维交付 -> runtime 扩展 -> 冻结`
