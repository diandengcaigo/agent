# AgentHub V10 范围冻结声明

> **状态:** ✅ 已冻结 (Frozen)
> **冻结日期:** 2026-07-18
> **冻结版本:** v1.0
> **基线:** V9 GA — `v9.0.0-post4` (`fa3bf22b71ca78ab229ded628a29e7aa88822bdc`)
> **当前 HEAD:** `7cd5c14ecba11fa3fbe4b0fdea81a4d6ee12040e`
> **关联:** [V10 RFC](./v10-rfc.md) · [V10 POC Decision Record](./v10-poc-decision-record.md) · [V10 Architecture ADR](./v10-architecture-adr.md)

---

## 1. 冻结声明

自 **2026-07-18** 起，AgentHub V10 版本范围正式冻结。

冻结范围包括本文件定义的**包含项**和**排除项**。在此之后：

- **不新增**战略方向——所有 V10 工作必须属于已定义的 5 个方向之一
- **不扩大**已有方向的工作范围——每个方向的 WP 从本文件定义的子能力集分解
- **不减少**排除项的覆盖——排除项在 V10 周期内保持排除
- **所有变更**必须通过 scope creep 控制流程（见第 5 节）

### 冻结之前已完成的工作

| 工作项 | 完成日期 | 状态 |
|--------|---------|------|
| V10 Pre-RFC | 2026-07-18 | ✅ 已完成 |
| POC-1~5 验证 (全部 KEEP) | 2026-07-18 | ✅ 已完成 |
| V10 RFC 草案 | 2026-07-18 | ✅ 已完成 |
| V10 POC 决策记录 | 2026-07-18 | ✅ 已完成 |
| V10 架构 ADR (ADR-001~005) | 2026-07-18 | ✅ 已完成 |
| V10 范围冻结 | 2026-07-18 | ✅ 已完成 |

---

## 2. 包含项 (In Scope)

V10 范围包含 **5 个战略方向**，每个方向包含以下核心能力子集：

### Direction A: Agent Mesh Runtime

| 能力 | 优先级 | Phase |
|------|--------|-------|
| 实例发现 (mDNS + Config Registry 双模式) | P0 | Phase 1 |
| 跨实例任务路由 (一跳委托) | P0 | Phase 1 |
| 全双工通信 (WebSocket + SSE fallback) | P0 | Phase 1 |
| 信任建立 (V9 Federation Credential 扩展) | P0 | Phase 1 |
| Middleware Pipeline (discovery → routing → auth → transport) | P0 | Phase 1 |
| 健康检测 + 指数退避重连 | P1 | Phase 2 |
| 事件桥接 (远程 StreamEvent → 本地 EventBus) | P2 | Phase 2 |
| 证据签名 (Ed25519) | P2 | Phase 2 |

### Direction B: Self-Improving Agent Ecosystem

| 能力 | 优先级 | Phase |
|------|--------|-------|
| 运行结果追踪 (滑动窗口) | P0 | Phase 2 |
| 失败分析 (5 种错误类型分类) | P0 | Phase 2 |
| Prompt 变异 (LLM 生成 diff, ≤20% 变更) | P0 | Phase 2 |
| 审批门禁 (PAAC PROMPT_MUTATION) | P0 | Phase 2 |
| 版本化 & 回滚 (行级 UPDATE < 1ms) | P0 | Phase 2 |
| 降级检测 (前后各 10 runs, 阈值 20%) | P0 | Phase 2 |
| Cooldown 机制 (1 小时) | P1 | Phase 2 |

### Direction C: AI Production Observability & Operations

| 能力 | 优先级 | Phase |
|------|--------|-------|
| Span 采集 (5 种 type: agent_run, adapter_call, tool_exec, llm_inference, artifact_write) | P1 | Phase 2 |
| Async batch 持久化 (SQLite, 500ms/50 spans) | P1 | Phase 2 |
| Waterfall UI (/v10/observability) | P1 | Phase 2 |
| 成本关联 (runId → billingCostRecords) | P1 | Phase 2 |
| TTL 过期 (默认 30 天可配置) | P1 | Phase 2 |
| REST API (/api/v10/observability) | P1 | Phase 2 |

### Direction D: Agent SDK & Toolchain

| 能力 | 优先级 | Phase |
|------|--------|-------|
| SDK 包骨架 (`packages/agenthub-sdk/`) | P0 | Phase 1 |
| `defineTool()` + Zod 类型推导 → JSON Schema 自动编译 | P0 | Phase 1 |
| `defineAgent()` 声明式 Agent 构建 | P0 | Phase 1 |
| `registerTools()` 批量注册 (SDK → ToolDef 1:1 兼容) | P0 | Phase 1 |
| `createTestHarness()` replay 模式 | P1 | Phase 1 |
| `testTool()` 单工具单元测试 | P1 | Phase 1 |
| Dogfooding: 至少 1 内置 Agent + 1 工具 SDK 重写 | P1 | Phase 2 |
| 单元测试 + 示例代码 | P1 | Phase 2 |

### Direction E: AI Governance & Compliance 2.0

| 能力 | 优先级 | Phase |
|------|--------|-------|
| 注入检测引擎 (正则规则引擎 Phase 1) | P1 | Phase 1 |
| 双阶段策略 (黑名单硬阻止 + 风险评分) | P1 | Phase 1 |
| 四模式配置 (disabled / audit-only / strict / block) | P1 | Phase 1 |
| 不可变审计追踪 (扩展 V9 audit-service) | P1 | Phase 1 |
| 策略版本管理 (JSON 规则文件 + 内存加载) | P1 | Phase 1 |
| 编码绕过检测 (base64/hex/unicode) | P1 | Phase 1 |
| 双扫描点 (MessageScanner + ToolScanner) | P1 | Phase 1 |

### 实施阶段总览

```
Phase 1 (Sprint 1-2) — 基础 + SDK
  ├─ Direction D: SDK 包创建 + defineTool/defineAgent     5d
  ├─ Direction A: Mesh 基建 (发现 + 路由 + 执行)           8d
  └─ Direction E: Governance Phase 1 (规则引擎 + 审计)     4d

Phase 2 (Sprint 3-4) — 自治 + 可观测
  ├─ Direction B: Self-Improvement 完整流程                 4d
  ├─ Direction C: Trace 后端 + Waterfall UI                 4d
  └─ Direction A: 事件桥接 + 证据签名                       2d

Phase 3 (Sprint 5-6) — 完善 + 合规
  ├─ Direction E: ML 检测器 + 合规 Dashboard                2d
  ├─ Direction C: Cost Dashboard + 告警基础                  1d
  └─ SDK Dogfooding + 文档                                  1d
```

---

## 3. 排除项 (Out of Scope)

以下能力在 V10 周期内被**明确排除**：

| # | 排除项 | 理由 | 可能评估版本 |
|---|--------|------|-------------|
| 1 | **Direction F: Rich Media & Real-Time** (STT/TTS/WebRTC/视频处理) | POC 未启动。V10 聚焦基础设施和自治，实时媒体需大量新基础设施（GPU/音频处理），与 V10 核心目标不直接耦合 | V11 |
| 2 | **V9 回移植** — V10 新增功能不回移植到 V9 | V9 维护 lane 存在 (`develop/v9`)，V10 不重开 V9 scope | — |
| 3 | **重复 V9 运行时** — 不重建 Federation/Billing/Evidence 运行时 | V9 已发货。V10 可编排但不重复 | — |
| 4 | **原生移动 SDK** — 不开发 Android/iOS 原生 SDK | Companion app (Capacitor) 覆盖移动端 | V11+ |
| 5 | **仅云基础设施** — 不依赖云服务（AgentHub 保持本地优先） | SQLite/PostgreSQL 必须继续作为自托管选项 | — |
| 6 | **新数据库引擎** — 不引入 MongoDB/向量引擎/其他 | Drizzle + SQLite/PostgreSQL 继续为唯一持久化层 | V12+ |
| 7 | **沙箱外直接代码执行** — 不扩展现有 Sandbox 边界 | Sandbox + Workspace 安全边界不变 | — |
| 8 | **完整 IDE** — 不构建全功能代码编辑器 | SDK 保持轻量，调试工具属于平台 | V11+ |
| 9 | **V2-V5 运行时移除** — 不移除遗留兼容性 | 向后兼容性保持，无强制迁移 | V11+ |
| 10 | **完整的 RLHF/强化学习** — 不实施全 RLHF 训练管道 | POC-2 确认滑动窗口 + 审批门禁已足够，RLHF 超出 V10 | V12+ |
| 11 | **OpenTelemetry Collector 部署** — 不强制部署 OTel Collector | POC-3 确认 SQLite 1:1 trace 已足够；Collector 是可选扩展 | V11 |

### 边界情形说明

| 情形 | 处理规则 |
|------|---------|
| 排除项中出现紧急安全需求 | 可启动紧急例外流程（需 PM + Tech Lead + Security Lead 三方签字） |
| 排除项涉及 V9 兼容性修复 | 通过 `develop/v9` 维护 lane 处理，不纳入 V10 |
| 排除项的基础设施被 V10 组件间接依赖 | 允许通过接口/适配器模式预留集成点，但不实现完整功能 |

---

## 4. 基线 Commit

| 参考 | Commit Hash | 说明 |
|------|------------|------|
| V9 GA | `9bfc1dcccbab9e26e80ce9cc4342a375142e2f1b` | `v9.0.0` 正式发布 |
| V9 post-GA 基线 | **`fa3bf22b71ca78ab229ded628a29e7aa88822bdc`** | `v9.0.0-post4` — V10 分支创建基准 |
| 冻结时刻 HEAD | `7cd5c14ecba11fa3fbe4b0fdea81a4d6ee12040e` | 范围冻结时的当前开发分支 HEAD |
| POC 分支 | N/A | POC 验证在独立分支完成，已验证结果并入 RFC |

### 分支策略

```
V9:  develop/v9  ←─── 维护 lane (critical/P0/P1 修复)
                     │
V10: develop/v10 ←── 从 v9.0.0-post4 基线创建
                     │
                     └── feature/*  (各方向 WP 分支)
```

---

## 5. 冻结规则 — Scope Creep 控制

### 5.1 一般规则

1. **默认拒绝** — 任何超出冻结范围的变更默认被拒绝
2. **P0 例外** — 仅以下情形可申请例外：(a) 已包含能力的范围修正（非新增）；(b) 修复范围冻结前未发现的阻塞性技术债务；(c) 安全/合规紧急修复
3. **紧急通道** — 例外需 **PM + Tech Lead + 相关方向负责人** 三方签署

### 5.2 例外流程

```mermaid
flowchart TD
    A[发现范围外需求] --> B{是否属于排除项?}
    B -->|是| C[默认拒绝\n记录到 V11 候选]
    B -->|否| D{是否属于\nP0 例外条件?}
    D -->|否| C
    D -->|是| E[创建 Scope Exception Request]
    E --> F{三方评审\nPM + Tech Lead + 方向负责人}
    F -->|通过| G[更新范围声明\n+ 版本号 + 理由]
    F -->|拒绝| C
```

### 5.3 例外申请表

| 字段 | 说明 |
|------|------|
| 请求 ID | `SER-{序号}` |
| 请求日期 | 日期 |
| 请求人 | 姓名 |
| 变更描述 | 具体变更内容 |
| 与包含项的关系 | 属于哪个方向/能力的扩展 |
| 排除项冲突 | 是否与排除项冲突 |
| 影响分析 | 对交付时间、资源、质量的影响 |
| 三方签字 | PM / Tech Lead / 方向负责人 |

### 5.4 范围变更记录

| 日期 | 变更类型 | 描述 | 审批人 | SER ID |
|------|---------|------|--------|--------|
| — | — | 初始冻结版本 | — | — |

---

## 6. 工作量汇总

| 方向 | 估计工作量 | 占比 |
|------|-----------|------|
| A: Agent Mesh Runtime | 10 天 | 32% |
| B: Self-Improving Agent | 4 天 | 13% |
| C: Observability & Operations | 4 天 | 13% |
| D: Agent SDK | 5 天 | 16% |
| E: Governance 2.0 | 4 天 | 13% |
| Phase 间集成 + 测试 + 文档 | 4 天 | 13% |
| **合计** | **~31 天** | **100%** |

---

## 7. 发布准则

| 准则 | 要求 |
|------|------|
| 质量门禁 | V9 E2E 测试全量通过 + 新增 V10 测试全量通过 |
| 回归门禁 | 零 V9 regression (feature flag 默认关闭) |
| 文档门禁 | 所有新增 API 端点有 OpenAPI 描述 + 管理员指南更新 |
| 升级路径 | V9 → V10 增量更新，无破坏性迁移 |
| 回滚能力 | 所有 V10 Schema 变更可通过 DROP TABLE / ALTER 回滚 |

---

> **本文件是 V10 范围冻结的正式记录。冻结后任何范围变更必须通过第 5 节定义的例外流程。**
>
> 签署人：
> - PM: __________________
> - Tech Lead: __________________
> - 架构师: __________________
