# POC-5 基线分析 — AI Governance 可复用现有代码组件清单

> **POC**: AI Governance — Prompt Injection Detection & Audit Trail  
> **分析日期**: 2026-07-18  
> **基线版本**: V9 post-GA (`v9.0.0-post4`)

---

## 目录

1. [分析范围](#1-分析范围)
2. [审计服务 — `audit-service.ts`](#2-审计服务)
3. [安全基线 — `security.ts`](#3-安全基线)
4. [工具网关 — `tool-gateway.ts` / `tool-invocation-service.ts`](#4-工具网关)
5. [自主风险守卫 — `autonomy-guard-service.ts`](#5-自主风险守卫)
6. [控制面审计 — `control-plane-audit.ts`](#6-控制面审计)
7. [能力导入治理 — `capability-import-governance.ts`](#7-能力导入治理)
8. [Prompt 变异 — `prompt-mutator.ts`](#8-prompt-变异)
9. [Bash 命令审批 — `bash-command-approval.ts`](#9-bash-命令审批)
10. [安全文档与权限隔离](#10-安全文档与权限隔离)
11. [可复用决策表](#11-可复用决策表)
12. [需要新增的部分](#12-需要新增的部分)
13. [依赖关系图](#13-依赖关系图)
14. [风险与注意事项](#14-风险与注意事项)

---

## 1. 分析范围

| # | 组件 | 文件路径 | POC-5 用途 | 分析结论 |
|---|------|---------|-----------|---------|
| 1 | **Audit Service** | `src/server/audit-service.ts` | 审计事件持久化 — 注入检测结果记录 | ✅ 核心复用 |
| 2 | **Security Baseline** | `src/server/security.ts` | 现有黑名单策略参考 — 注入检测可采样相同模式 | ⚠️ 参考设计模式 |
| 3 | **Tool Gateway** | `src/server/tool-gateway.ts` | 工具调用链路中的注入扫描插入点 | ⚠️ 需扩展中间件 |
| 4 | **Tool Invocation Service** | `src/server/tool-invocation-service.ts` | 工具调用审计（输入 hash、风险等级） | ✅ 直接复用 |
| 5 | **Autonomy Guard Service** | `src/server/autonomy/autonomy-guard-service.ts` | 风险评估模式参考 — 用于注入风险评分 | ⚠️ 参考设计模式 |
| 6 | **Control Plane Audit** | `src/server/control-plane-audit.ts` | 审计元数据结构 — actor/resource/change 元数据 | ✅ 直接复用 |
| 7 | **Capability Import Governance** | `src/server/capability-import-governance.ts` | 治理框架设计模式参考（兼容性矩阵、溯源追踪） | ⚠️ 参考设计模式 |
| 8 | **Prompt Mutator** | `src/server/self-improvement/prompt-mutator.ts` | Prompt 文本分析模式参考 | ⚠️ 参考设计模式 |
| 9 | **Bash Command Approval** | `src/server/bash-command-approval.ts` | 两阶段审批模式（黑名单 + 风险分类） | ✅ 设计模式复用 |
| 10 | **E2E Auth Flow** | `e2e/v3-auth-flow.spec.ts` | 认证测试模式参考 | ⚠️ 参考测试模式 |

---

## 2. 审计服务

### 2.1 接口摘要 — `src/server/audit-service.ts`

```typescript
// ─── 实体类型 ───
type AuditEntityType =
  | 'project' | 'task' | 'run' | 'approval'
  | 'tool_invocation' | 'review'
  | 'control_plane' | 'partner'

// ─── 动作类型 ───
type AuditAction =
  | 'created' | 'updated' | 'deleted' | 'approved'
  | 'rejected' | 'executed' | 'expired' | 'completed' | 'failed'

// ─── 核心操作 ───
recordAuditEvent(input): Promise<AuditEventRow>
listAuditEvents(options): Promise<AuditEventRow[]>
getAuditEvent(id): Promise<AuditEventRow | null>
listAuditEventsForEntity(entityType, entityId): Promise<AuditEventRow[]>
```

### 2.2 审计事件行结构

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | 唯一 ID (`newAuditEventId()`) |
| `projectId` | string \| null | 项目上下文 |
| `entityType` | string | 实体类型 |
| `entityId` | string | 实体 ID |
| `action` | string | 动作类型 |
| `actorId` | string \| null | 执行者 |
| `metadata` | JSON \| null | 自定义元数据（关键扩展点） |
| `eventOrdinal` | number | 单调递增序号 |
| `createdAt` | number | 时间戳 |

### 2.3 POC-5 复用评估

**✅ 直接复用** — 注入检测结果可以直接使用 `recordAuditEvent()` 持久化，通过扩展 `AuditEntityType` 增加 `'prompt_injection'` 类型，并将检测详情（规则名称、输入 hash、风险评分、策略版本）填入 `metadata`。

**注意点:**
- 当前 audit-service 使用 SQLite，无 TTL 过期机制 — POC-5 需确认 audit 数据量增长对性能的影响
- `eventOrdinal` 是全局自增 — 注入检测事件的序号会影响 audit 流的有序性
- 当前无签名/防篡改机制 — 需评估是否需要额外的证据完整性保护

---

## 3. 安全基线

### 3.1 接口摘要 — `src/server/security.ts`

```typescript
getBannedPatterns(platform: Platform): RegExp[]
findBannedPattern(command: string, platform?: Platform): RegExp | null
```

当前实现了两套黑名单规则:
- **POSIX**: `rm -rf /`, `sudo`, `chmod ... /`, fork bomb, `curl|bash`, `eval`, `exec`
- **Windows**: 删除/格式化/关机/注册表编辑/远程执行等

### 3.2 POC-5 复用评估

**⚠️ 参考设计模式** — security.ts 展示了**确定性规则匹配**的最佳实践:
1. 规则以 `RegExp[]` 数组组织，平台分别维护
2. 匹配函数返回匹配的规则（而非只返回 boolean），支持审计记录哪个规则触发
3. 测试代码 (`security.test.ts`) 结构清晰，`expectBanned`/`expectAllowed` 辅助函数可直接复用

**POC-5 应用**: 注入检测的**第一阶段 — 简单规则引擎 (Simple Rules)** 可以直接复用此模式:
- `getPromptInjectionPatterns()` 返回 RegExp 数组
- `findInjectionPattern()` 扫描 user message / tool output
- 同样返回匹配的规则引用，便于审计

---

## 4. 工具网关

### 4.1 接口摘要 — `src/server/tool-gateway.ts`

```typescript
executeToolInvocation(toolName, args, ctx, options): Promise<ToolResult>
```

**当前流程:**
1. **Route**: `routeToolInvocation(toolName)` → 确定 tool + policy（riskLevel, approvalRequired）
2. **Record Start**: `recordToolInvocationStart()` → 持久化调用开始
3. **Execute**: `tool.handler(args, ctx)` → 执行业务逻辑
4. **Record Finish**: `recordToolInvocationFinish()` → 持久化结果
5. **Return**: ToolResult 回 adapter/runner

### 4.2 POC-5 复用评估

**⚠️ 需扩展中间件** — ToolGateway 是注入扫描的理想插入点:

| 扫描点 | 位置 | 说明 |
|--------|------|------|
| **输入扫描 (input)** | Step 1-2 之间 | 扫描 tool args 中的 prompt 注入模式 |
| **输出扫描 (output)** | Step 3-4 之间 | 扫描 tool result 中的 prompt 注入泄漏 |
| **风险阻断** | Step 2 之前 | 在 `strict/block` 模式下，高风险注入直接拒绝调用 |

**扩展方案:**
- 添加 `injectionScanner` 中间件函数，组合到 `executeToolInvocation` 流程
- 对原有 `routeToolInvocation` 的 policy 扩展，增加 `injectionPolicy: { scanInput: boolean, scanOutput: boolean, blockOnScan: boolean }`

---

## 5. 自主风险守卫

### 5.1 接口摘要 — `src/server/autonomy/autonomy-guard-service.ts`

```typescript
class AutonomyGuardService {
  assessAction(action): Promise<ActionAssessment>
  riskScore(action): number   // 0-100
  approve(action, approver): Promise<ActionAssessment>
  deny(action, reason): Promise<ActionAssessment>
  escalate(action): Promise<ActionAssessment>
}

type RiskLevel = 'low' | 'medium' | 'high' | 'critical'
```

**风险评分策略:**
- 动作类型惩罚: delete(+35) > execute(+25) > write(+15)
- 资源敏感性: secrets(+30), agent self-modify(+40), production(+20)
- 输入内容: rm -rf(+40), sudo(+20)
- 工作区内操作减分: workspace/temp(-15)

### 5.2 POC-5 复用评估

**⚠️ 参考设计模式** — AutonomyGuardService 的风险评分模型可直接用于注入风险评分:

| AutonomyGuard 模式 | POC-5 等价模式 |
|-------------------|----------------|
| `riskScore(action)` | `scorePromptInjection(input)` |
| `RiskLevel` 层次 | `InjectionRiskLevel` (low/medium/high/critical) |
| `assessAction` → 需要审批 | `scanInput` → 需要阻断或标记 |
| `escalate` 升级 | `escalateInjection` 升级到审计/人工 |

---

## 6. 控制面审计

### 6.1 接口摘要 — `src/server/control-plane-audit.ts`

```typescript
type ControlPlaneActorType = 'system' | 'user' | 'agent' | 'orchestrator' | 'unknown'

interface ControlPlaneAuditDetails {
  resourceType: string
  resourceId: string
  actorType?: ControlPlaneActorType | null
  actorId?: string | null
  requestId?: string | null
  correlationId?: string | null
  result?: 'success' | 'failure'
  changeSummary?: Record<string, unknown> | null
  extra?: Record<string, unknown> | null
}

buildControlPlaneAuditMetadata(details): Record<string, unknown>
summarizeChangedFields(before, after, keys): Record<string, { before, after }>
summarizeObjectKeys(value): { keys: string[] }
maskSensitiveKeys(keys): string[]
```

### 6.2 POC-5 复用评估

**✅ 直接复用** — `buildControlPlaneAuditMetadata` 和 `ControlPlaneAuditDetails` 结构清晰，可直接用于构建注入检测事件的 audit metadata:

```typescript
// POC-5 注入检测审计示例
buildControlPlaneAuditMetadata({
  resourceType: 'agent_message',
  resourceId: messageId,
  actorType: 'agent',
  actorId: agentId,
  requestId: runId,
  result: injectionFound ? 'failure' : 'success',
  changeSummary: {
    injectionPattern: 'sql_injection',
    riskScore: 85,
    policyVersion: 'v1.0',
    inputHash: sha256(input),
    mode: 'audit-only',
  },
})
```

---

## 7. 能力导入治理

### 7.1 接口摘要 — `src/server/capability-import-governance.ts`

```typescript
interface CapabilityImportGovernance {
  capabilityFamily: 'skill' | 'pack'
  sourceType: 'registry' | 'builtin' | 'external'
  sourceId: string
  sourceVersion: string
  targetOrganizationId: string
  targetRole: CapabilityRole
  compatibility: CapabilityCompatibilityMatrix  // PASS / FAIL / WARN
  permissionSummary: CapabilityPermissionSummary
  provenanceRef: string    // 溯源引用
  rollbackRef: string      // 回滚引用
  sourceRefs: string[]     // 来源引用列表
}

buildCapabilityImportGovernance(input): CapabilityImportGovernance
buildSkillBundleGovernance(input): CapabilityImportGovernance
buildPackGovernance(input): CapabilityImportGovernance
```

### 7.2 POC-5 复用评估

**⚠️ 参考设计模式** — 兼容性矩阵设计模式可直接映射到注入检测:

```typescript
// 注入检测结果 — 借鉴 CapabilityCompatibilityMatrix
interface InjectionDetectionResult {
  status: 'PASS' | 'WARN' | 'FAIL'
  scans: InjectionScan[]       // 类比 compatibility.checks
  warnings: string[]           // 类比 compatibility.warnings
  summary: {                   // 类比 permissionSummary
    riskScore: number
    matchedPatterns: string[]
    action: 'allow' | 'audit' | 'block'
  }
}
```

---

## 8. Prompt 变异

### 8.1 接口摘要 — `src/server/self-improvement/prompt-mutator.ts`

```typescript
// Prompt 变异策略
type MutationStrategy = 'add_instruction' | 'simplify_prompt' | 'adjust_tone' | 'combined'

// 变异结果
interface PromptMutation {
  agentId: string
  oldPrompt: string
  newPrompt: string
  diff: string
  strategy: MutationStrategy
  reasoning: string
  confidence: number
}

selectStrategy(analysis): { strategy, reasoning, confidence }
generatePromptVariant(currentPrompt, analysis, strategy): { newPrompt, diff }
computeUnifiedDiff(original, modified): string
validateProposal(original, proposed, strategy): ValidationResult
```

### 8.2 POC-5 复用评估

**⚠️ 参考设计模式** — PromptMutator 展示了:
1. 对 Agent prompt 的文本分析模式
2. Unified diff 生成（`computeUnifiedDiff`）可用于注入检测的规则版本 diff
3. 变体验证模式（`validateProposal`）可用于注入检测的假阳性分析

---

## 9. Bash 命令审批

### 9.1 接口摘要 — `src/server/bash-command-approval.ts`

```typescript
classifyBashApproval(command: string, platform: Platform): BashApproval
// 两阶段: 黑名单(硬阻止) → 风险分级(软审批)
interface BashApproval {
  required: boolean
  reason: string
}
```

### 9.2 POC-5 复用评估

**✅ 设计模式复用** — bash-command-approval 的两阶段模式是注入检测的理想架构:

```
Stage 1 — Blacklist (Hard Block)
    ↓ 确定性规则匹配（如已知注入模式）
    ↓ 匹配 → 直接拒绝（strict 模式）或 audit 记录（audit-only 模式）
Stage 2 — ML Risk Classification (Soft Block)
    ↓ 模型评分（低/中/高）
    ↓ 高风险 → 需要人工审批
    ↓ 中风险 → audit 记录
    ↓ 低风险 → 放行
```

---

## 10. 安全文档与权限隔离

### 10.1 安全文档摘要

| 文档 | 位置 | 关键内容 |
|------|------|---------|
| Agent Permission Isolation | `docs/security/agent-permission-isolation.md` | Agent 权限矩阵、工具风险分类、workspace 隔离 |
| Security & Approval Model | `docs/security-and-approval.md` | ToolGateway 架构、Bash 审批、Workspace 沙箱、SecretStore、审计溯源、Veto 规则 |

### 10.2 POC-5 应用

**现有安全架构对注入检测的启示:**
1. **LLM 输出不可信** — 现有模型假设与 POC-5 一致
2. **分层安全** — 黑名单 + 风险分级 + 审批的三层模式可扩展到注入检测
3. **审计溯源** — 现有工具调用审计（input hash、风险等级、执行结果）可直接扩展为注入检测审计
4. **Workspace 隔离** — 即使注入成功，workspace 沙箱仍然是最后防线

---

## 11. 可复用决策表

| 功能 | V9 资产 | 决策 | 理由 |
|------|---------|------|------|
| 审计事件持久化 | `audit-service.ts` | ✅ **复用** | 扩展 entityType + metadata 即可 |
| Audit 元数据结构 | `control-plane-audit.ts` | ✅ **复用** | actor/resource/change 模式直接适用 |
| 工具调用审计 | `tool-invocation-service.ts` | ✅ **复用** | input hash、风险等级记录 |
| 黑名单模式 | `security.ts` | ✅ **复用** | RegExp[] + 匹配函数模式 |
| 风险评分模型 | `autonomy-guard-service.ts` | ⚠️ **参考** | 0-100 评分 + RiskLevel 层次 |
| 两阶段审批 | `bash-command-approval.ts` | ✅ **复用** | 硬阻止 + 软审批架构 |
| 兼容性矩阵 | `capability-import-governance.ts` | ⚠️ **参考** | PASS/WARN/FAIL + checks 数组 |
| 治理 UI 模式 | PAAC components | ⚠️ **参考** | 审批门禁 UI |
| E2E 测试模式 | `v3-auth-flow.spec.ts` | ⚠️ **参考** | API 认证测试模式 |
| Prompt 文本分析 | `prompt-mutator.ts` | ⚠️ **参考** | 文本分析和 diff 生成 |
| 注入检测 | — | 🆕 **新写** | 核心新功能 |
| ML 检测模型集成 | — | 🆕 **新写** | 可选 ML 检测器 |
| 审计防篡改 | — | 🆕 **新写** | 签名/证据链 |
| 策略版本管理 | — | 🆕 **新写** | 检测策略版本化 |
| 假阳性管理 | — | 🆕 **新写** | FP 反馈闭环 |
| 合规 dashboard | — | 🆕 **新写** | EU AI Act 透明度仪表板 |

---

## 12. 需要新增的部分

### 12.1 必须新增（POC-5 验证必要）

| # | 组件 | 说明 | 优先级 |
|---|------|------|--------|
| **N1** | **注入检测引擎** | 核心检测器 — 支持简单规则 + ML 模型两种策略 | 🔴 P0 |
| **N2** | **检测策略管理器** | 规则/模型版本管理、热加载、策略配置 | 🔴 P0 |
| **N3** | **Agent 输入/输出扫描中间件** | 注入到 AgentRunner / ToolGateway 的扫描点 | 🔴 P0 |
| **N4** | **注入检测审计事件** | 扩展 audit-service 的实体类型，记录检测结果 | 🔴 P0 |
| **N5** | **模式配置** | `audit-only` / `strict` / `block` 模式切换 | 🟡 P1 |

### 12.2 可选新增（POC-5 验证后）

| # | 组件 | 说明 | 优先级 |
|---|------|------|--------|
| **N6** | **ML 检测模型集成** | 可选 ML 模型（如基于 Transformer 的分类器） | 🟡 P1 |
| **N7** | **审计证据签名** | 防篡改 audit trail（类 evidence 签名） | 🟡 P1 |
| **N8** | **策略版本化 UI** | 配置/查看检测策略版本 | 🟢 P2 |
| **N9** | **合规 Dashboard** | EU AI Act 透明度仪表板 | 🟢 P2 |
| **N10** | **假阳性反馈闭环** | 允许用户标记 FP 以改进检测策略 | 🟢 P2 |
| **N11** | **编码/混淆检测** | base64/hex/unicode 绕过检测 | 🟡 P1 |

---

## 13. 依赖关系图

```
┌─────────────────────────────────────────────────────────────┐
│                   新写层 (POC-5)                              │
│                                                             │
│  ┌──────────────────┐  ┌──────────────────┐                 │
│  │ N1: 注入检测引擎  │  │ N2: 策略管理器   │                 │
│  │ (规则 + ML接口)   │  │ (版本 + 配置)    │                 │
│  └───────┬──────────┘  └────────┬─────────┘                 │
│          │                      │                           │
│  ┌───────┴──────────────────────┴──────────┐                │
│  │ N3: 扫描中间件 (AgentRunner/ToolGateway) │               │
│  └───────┬──────────────────────┬──────────┘                │
│          │                      │                           │
│  ┌───────┴──────────┐  ┌───────┴──────────┐                │
│  │ N4: 审计事件记录  │  │ N5: 模式配置     │                │
│  │ (audit service)  │  │ (audit-only/     │                │
│  │                  │  │  strict/block)   │                │
│  └───────┬──────────┘  └──────────────────┘                │
├──────────┼──────────────────────────────────────────────────┤
│    复用层 (V9)                                               │
│          │                                                   │
│  ┌───────┴──────────┐  ┌──────────────────────┐             │
│  │ audit-service.ts │  │ control-plane-audit  │             │
│  │ (事件持久化)      │  │ (元数据结构)          │             │
│  └──────────────────┘  └──────────────────────┘             │
│                                                             │
│  ┌──────────────────┐  ┌──────────────────────┐             │
│  │ security.ts      │  │ bash-command-approval│             │
│  │ (黑名单模式)      │  │ (两阶段审批架构)      │             │
│  └──────────────────┘  └──────────────────────┘             │
│                                                             │
│  ┌──────────────────┐  ┌──────────────────────┐             │
│  │ autonomy-guard   │  │ tool-gateway.ts       │            │
│  │ (风险评分参考)    │  │ (扫描插入点)          │             │
│  └──────────────────┘  └──────────────────────┘             │
└─────────────────────────────────────────────────────────────┘
```

---

## 14. 风险与注意事项

### 14.1 已知风险

| # | 风险 | 级别 | 缓解措施 |
|---|------|------|---------|
| R1 | **简单规则引擎假阳性高** — 纯正则匹配可能产生大量误报 | 🔴 **高** | POC 必须记录 FP 率；超过 5% 视为失败 |
| R2 | **ML 模型引入不可控延迟** — 推理延迟可能超过 10% 阈值 | 🟠 **中** | POC 先做简单规则 MVP，ML 作为可选；延迟超 20% 即失败 |
| R3 | **扫描插入点增加调用链延迟** — ToolGateway 已有风险评分 + 审计 | 🟠 **中** | 扫描与现有 risk 评估并行化；benchmark 延迟增量 |
| R4 | **审计数据量爆炸** — 每次消息/工具调用都产生注入检测审计事件 | 🟠 **中** | 仅在检测到注入时记录 audit event；PASS 结果可降采样 |
| R5 | **编码/混淆绕过** — base64、hex、unicode 编码的攻击可绕过正则 | 🔴 **高** | POC 必须测试常见绕过方式；不绕过即作为验收条件 |
| R6 | **LLM 自身对抗性 prompt** — 注入检测是 LLM 的博弈问题 | 🟠 **中** | POC 目标不是完美检测，而是可审计的检测层 |

### 14.2 设计约束

1. **V9 完全向后兼容** — 注入检测默认不开启（`injectionGuard.enabled: false`）
2. **延迟预算** — 扫描 + 审计延迟 < 10% 消息处理时间
3. **假阳性预算** — FP 率 < 1%（简单规则）或 < 5%（ML 增强）
4. **无新数据库引擎** — SQLite/PostgreSQL 继续使用
5. **可插拔检测器** — 简单规则和 ML 检测器实现统一接口
6. **模式可配置** — 每个 conversation 可配置 `audit-only` / `strict` / `block` 模式

### 14.3 推荐实施顺序

```
Phase 1 ── 简单规则引擎 + 审计集成
  N1 (简单规则: RegExp) → N3 (ToolGateway 中间件) → N4 (审计事件记录)

Phase 2 ── 策略管理 + 模式配置
  N2 (策略版本化) → N5 (audit-only/strict/block) → N1 (扩展规则集)

Phase 3 ── ML 检测器集成 (可选)
  N6 (ML 模型接口) → 对比 simple rules vs ML 效果 → 延迟 benchmark

Phase 4 ── 防绕过 + 合规 UI
  N11 (编码检测) → N9 (合规 Dashboard) → N10 (FP 反馈闭环)
```

---

## 附录：关键源码路径

| 文件 | 行数 | 关键内容 |
|------|------|---------|
| `src/server/audit-service.ts` | 202 | 审计事件 CRUD + ordinal |
| `src/server/security.ts` | 64 | 黑名单规则模式 |
| `src/server/tool-gateway.ts` | 112 | 工具调用执行网关 |
| `src/server/autonomy/autonomy-guard-service.ts` | 181 | 风险评分模型 |
| `src/server/control-plane-audit.ts` | 69 | 审计元数据结构 |
| `src/server/capability-import-governance.ts` | 200 | 治理框架 |
| `src/server/self-improvement/prompt-mutator.ts` | 593 | Prompt 文本分析 |
| `src/server/bash-command-approval.ts` | 77 | 两阶段审批 |
| `docs/security/agent-permission-isolation.md` | 64 | 权限隔离文档 |
| `docs/security-and-approval.md` | 353 | 安全架构文档 |
| `e2e/v3-auth-flow.spec.ts` | 92 | E2E 测试模式 |
