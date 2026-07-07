# AgentHub v1.0.0-rc.1 Release Notes

> **发布日期:** 2026-07-07
> **版本:** v1.0.0-rc.1
> **状态:** Release Candidate 1

---

## 概述

AgentHub v1.0.0-rc.1 是 AgentHub 平台的第一个发布候选版本。该版本聚焦于 Native Multi-Agent 核心工作流的本地可用性，包含完整的任务调度、审批、事件追踪、审计和安全控制体系。版本基于 `native-multi-agent-v1-rc3-local-hardening` 基线构建，provider 证据门禁已通过 openai-compatible DeepSeek 烟雾测试（2026-06-27）满足。

---

## 新增 V1 Stable 功能

### 1. Project Wizard（项目向导）
- 可视化引导创建项目，支持填写项目名称、目标和预算确认
- 创建后自动跳转项目详情页，支持多阶段状态流转

### 2. Task Graph（任务图谱）
- 基于 DAG 的任务编排和执行循环
- 支持任务依赖关系（dependsOn）、Claim/Complete 操作
- 自动任务生命周期追踪：`READY → RUNNING → COMPLETED / FAILED`
- 任务暂时不可用（lease）机制，支持并发安全

### 3. Approval Center（审批中心）
- 高风险操作需要人工审批
- 支持审批/拒绝操作，带决策理由记录
- 审批与任务绑定，审批通过后自动推进工作流
- 内嵌风险分类引擎（低/中/高三级）

### 4. Artifact Studio（产物工作室）
- 项目产物管理和发布 Manifest 追踪
- 支持 Release Manifest 快照和溯源（provenance）记录
- 产物版本化管理

### 5. Recovery Center（恢复中心）
- 失败任务重试（requeue-failed-tasks）
- 过期 lease 自动释放（release-expired-leases）
- 检查点（checkpoint）创建和恢复历史查看
- 决策记录持久化

### 6. Golden Path（黄金路径验证）
- 端到端自动化验证脚本（`pnpm golden-path:verify`）
- 覆盖完整项目生命周期：创建 → 规划 → 执行 → 审批 → 验证 → 完成
- 集成自动化的失败恢复验证

### 7. Native Multi-Agent 调度器
- Orchestrator 创建待处理调度计划 → 用户审批 → 子 Agent 执行任务
- Agent 通过 `report_task_status` / `report_task_result` 报告进度
- 任务事件日志完整记录：`task_created → task_assigned → task_started → result_submitted → verification_started → task_completed`
- 支持 Handoff（移交）、Missing Capability（能力缺失）、Missing Tool（工具缺失）三种场景
- 缺失能力/工具自动触发补救计划（remediation plan）

### 8. 事件流与审计
- 实时事件流（SSE）：`/api/projects/:id/events/stream`
- 独立审计页面 `/audit`，按对话/Agent/任务/事件类型筛选
- 任务事件时间线（Timeline）在对话执行界面可视化
- 事件类型包括：snapshot, task_created, task_assigned, task_started, handoff_requested, handoff_pending_approval, handoff_approved, handoff_dispatched, result_submitted, verification_started, task_completed, task_blocked, task_failed

### 9. Electron 桌面应用
- 基于 Electron 33 的桌面客户端
- 内嵌 Next.js standalone server，无需单独启动服务端
- 单实例锁，防止多开
- 窗口配置：1280×800 默认尺寸，最小 980×600
- 暗色背景（#0a0a0a），原生菜单栏
- 外链自动跳转 OS 默认浏览器，站外导航拦截
- 代理隔离：强制 direct 代理，避免系统代理干扰 localhost 请求

### 10. 内置 Agent 和技能系统
- 预置 Agent：Orchestrator（编排）、PM（项目经理）、Designer（设计师）、Frontend（前端）、Reviewer（评审员）
- 内置 FDS 工程师 Agent（`ag_fds_engineer`）和 ETF 分析师 Agent（`ag_etf_analyst`）
- FDS 仿真工具（`fds_sim`）：支持 list_cases/validate/run/mesh_check/analyze_plume
- ETF 实验室工具（`etf_lab`）
- 自定义 Agent 支持工具选择、权限矩阵配置

---

## 安全机制

### ToolGateway（工具网关）
- 统一的工具调用入口，拦截并记录所有工具调用
- 风险等级分类（低/中/高），根据工具类型自动判定
- 工具调用全链路审计：开始时间、输入哈希、结果、耗时、状态
- 支持工具级别审批策略

### SecretStore（密钥存储）
- AES-256-GCM 加密模块，用于 API Key 等敏感数据加密存储
- 密钥来源优先级：环境变量 `SECRET_STORE_KEY` → 本地密钥文件（`~/.bitdance-agenthub/secret-store.key`） → 自动生成
- 密文格式：`base64(iv):base64(authTag):base64(ciphertext)`
- API Key 脱敏显示（`maskApiKey`）：仅显示首尾4字符

### Workspace Guard（工作区守卫）
- 每个 Agent 可配置 `workspacePathAllowlist`
- 空列表 = 完整工作区访问；非空列表 = 限制到指定工作区相对路径
- 非法路径（超出工作区）自动忽略
- PAAC 监控面板含 Workspace Guard 指标

### 权限隔离矩阵
| 权限级别 | 操作类型 | 风险等级 | 行为 |
|---------|---------|---------|------|
| Read | `fs_read`, `fs_list`, `read_artifact`, `read_attachment` | 低 | 可自动调度 |
| Artifact Write | `write_artifact` | 低 | 不自动调度 |
| Workspace Write | `fs_write` | 中 | 需审批 |
| Execute | `bash` | 中 | 需审批，命令黑名单/审批层 |
| Publish | `deploy_artifact`, `deploy_workspace` | 高 | 需审批 |
| Hard Actions | `delete_file`, `database_migration`, `security_policy_change` | 高 | 需审批 |

### 外部 MCP 安全
- `trust='ask'` 模式：每工具每次对话审批（Custom / Claude Code）
- `trust='always'` 模式：Codex 仅暴露 stdio MCP 服务器
- 保留 `agenthub` MCP 命名空间，防止外部服务器覆盖内部桥接
- 危险 stdio 命令二次确认提示
- SSE 连接池管理 + OAuth `client_credentials` + Authorization Code / PKCE 支持

---

## Feature Flag 管理

Feature Flags 控制系统通过 `src/config/features.ts` 管理，支持环境变量 `AGENTHUB_FEATURES` 覆盖。

### V1 Stable（默认开启，8项）
| Flag | 说明 |
|------|------|
| `projectWizard` | 项目向导 |
| `taskGraph` | 任务图谱 |
| `approvalCenter` | 审批中心 |
| `artifactStudio` | 产物工作室 |
| `recoveryCenter` | 恢复中心 |
| `goldenPath` | 黄金路径 |
| `electron` | Electron 桌面应用 |
| `audit` | 审计功能 |

### 覆盖方式
```bash
# 环境变量覆盖（逗号分隔的 feature= true/false）
export AGENTHUB_FEATURES="mobileApi=true,pwa=true"
```

### 代码级覆盖
```typescript
import { buildFeatureFlags } from '@/config/features'
const flags = buildFeatureFlags({ mobileApi: true })
```

---

## 隐藏功能列表（P2 Ahead，默认关闭，8项）

| Flag | 说明 | 预期开放版本 |
|------|------|------------|
| `mobileApi` | 移动端 API 支持 | v1.1+ |
| `pwa` | PWA 渐进式 Web 应用 | v1.1+ |
| `githubPr` | GitHub PR 集成 | v1.2+ |
| `mcpExternalTools` | 外部 MCP 工具扩展 | v1.2+ |
| `workerDistributed` | 分布式 Worker | v2.0+ |
| `webhook` | Webhook 通知 | v1.1+ |
| `cron` | 定时任务 | v1.1+ |
| `notification` | 通知系统 | v1.1+ |

---

## 已知限制

### Native Multi-Agent
1. **Provider 覆盖范围有限** — v1.0 正式 provider 证据门禁已通过 DeepSeek 烟雾测试；OpenAI 和 Anthropic / Claude Code 的跨 provider 覆盖为后续扩展项，不阻塞此发布线。
2. **修复提示鲁棒性** — Scenario C（Missing Tool）的修复提示约束可能在不同 provider 间漂移，已通过测试覆盖只读修复降级行为。
3. **长期跨对话交接** — v1 范围外，暂不支持。
4. **完整审计仪表盘** — v1 范围外，任务事件是当前审计基底。

### Tool & Security
5. **SDK 适配器工具表面过滤** — 自定义工具注册条目 vs SDK 适配器工具表面过滤方式不同。
6. **`bash` 风险等级** — Handoff 风险默认中等级，破坏性命令预防由命令审批和黑名单层处理。
7. **Artifact Write 风险** — 除非有其他工具/权限/操作提高风险，artifact write 请求不自动视为中风险。
8. **Agent 工作区路径允许列表** — 在 Agent 创建/编辑对话框中配置工作区相对路径条目。

### Electron
9. **Codex 平台运行时** — 仅暴露 `trust='always'` stdio MCP 服务器，不暴露 `trust='ask'` 模式。
10. **macOS 公证** — `hardenedRuntime: false`，`gatekeeperAssess: false`，当前未启用 macOS 公证。

### Infrastructure
11. **SQLite ABI 切换** — `pnpm build` 后需运行 `pnpm sqlite:ensure:node` 恢复 Node ABI。
12. **Provider 烟雾测试配置** — 需要 `AGENTHUB_REAL_SMOKE_PROVIDER` 和 `AGENTHUB_REAL_SMOKE_MODEL` 环境变量。

---

## 后续路线图

### P1（下一版本 v1.1）
- OpenAI / Anthropic provider 烟雾测试和跨 provider 加固
- 移动端 API（mobileApi flag）
- PWA 支持（pwa flag）
- Webhook 通知（webhook flag）
- 定时任务（cron flag）
- 通知系统（notification flag）

### P2（后续版本 v1.2+）
- GitHub PR 集成（githubPr flag）
- 外部 MCP 工具扩展（mcpExternalTools flag）
- 完整审计仪表盘
- 长期跨对话交接
- 改进提示鲁棒性，减少 provider 漂移

### P3（v2.0+）
- 分布式 Worker（workerDistributed flag）
- 跨实例 Agent 共享
- AgentHub 2.0 技能系统、项目记忆、回顾周期
- 自动化/Profile/Review Cycle

---

## 贡献指南

### 开发环境准备
```powershell
# 确保 Node.js（Hermes runtime）在 PATH 中
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm dev
```

### 开发工作流
1. Fork 仓库并创建特性分支
2. 运行 `pnpm test` 确保现有测试通过
3. 为新功能添加 Vitest 测试
4. 为 UI 工作流添加 Playwright E2E 测试
5. 运行 `pnpm typecheck` 和 `pnpm lint` 确保代码质量
6. 提交 PR 并关联相关 Issue

### 代码规范
- TypeScript strict mode
- 遵循现有的 Drizzle ORM schema 模式
- 中文注释用于复杂逻辑说明
- 测试覆盖优先（单元测试 > 集成测试 > E2E）

---

## 反馈渠道

- **GitHub Issues**: [项目 Issues](https://github.com/bitdance/agenthub/issues)
- **内部讨论**: AgentHub 团队飞书群
- **文档**: `docs/` 目录下的架构决策记录和设计规格

---

## 验证命令

```powershell
# E2E 测试
$env:AGENTHUB_E2E_BROWSER_CHANNEL="chrome"
pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium

# 单元测试
pnpm test

# 类型检查
pnpm typecheck

# 代码检查
pnpm lint

# 构建
pnpm build

# 恢复 Node SQLite ABI
pnpm sqlite:ensure:node

# 黄金路径验证
pnpm golden-path:verify
```
