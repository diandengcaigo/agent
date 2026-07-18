# V9 → V10 迁移指南

> **版本**: V10 (Agent Mesh & Autonomous Ecosystem)
> **基线**: V9 GA (`v9.0.0-post4`)
> **分支**: `develop/v10`
> **更新日期**: 2026-07-18

---

## 1. 概述

V10 是 V9 的**增量扩展**，并非重构或大版本重写。所有 V9 API、数据 Schema、商业循环均保持完全不变。

- **API 不变** — 不修改、不删除任何 V9 端点
- **Schema 只增不改** — 不修改现有表结构，仅新增表或列
- **Feature Flag 默认关闭** — 所有 V10 新能力默认不启用
- **无损回滚** — 撤销 V10 schema 增量即可恢复 V9 状态

---

## 2. 新功能

### 2.1 Mesh 基建 (Agent Mesh Runtime)

| 项目 | 描述 |
|------|------|
| 能力 | P2P 实例发现 (mDNS + Config Registry)、跨实例任务路由、WebSocket 全双工通信、Ed25519 证据签名、事件桥接 |
| 配置 | `MESH_ENABLED=true` (默认关闭) |
| API | `/api/v10/mesh/*` |
| 前置条件 | 多个 AgentHub 实例需在同一网络中 |

### 2.2 Self-Improvement (Agent 自改进)

| 项目 | 描述 |
|------|------|
| 能力 | 滑动窗口触发 Agent 自我调优 (Prompt 优化、工具集演化)、PAAC 审批门禁保障、回归检测 (20% 阈值)、Cooldown 机制 |
| 配置 | `selfImprove.enabled: true` (默认 `false`) |
| 目录 | `src/server/self-improvement/` |

### 2.3 Observability (可观测性)

| 项目 | 描述 |
|------|------|
| 能力 | 分布式追踪 (OTel API)、Span 批量异步写入、性能面板、成本关联 dashboard、失败根因分析 |
| 配置 | `observability.enabled: true` (默认关闭) |
| API | `/api/v10/observability/*` |
| 存储 | `trace_spans`、`traces` 表 (SQLite/PostgreSQL) |
| 性能 | batch async flush，开销 < 5% |

### 2.4 SDK (`@agenthub/sdk`)

| 项目 | 描述 |
|------|------|
| 能力 | 类型安全的 Agent SDK (`defineTool()` + Zod 推导)、MockAdapter 测试框架、`registerTools()` 批量注册、代码量减少 ~73% |
| 包路径 | `packages/sdk/` |
| 使用方式 | `pnpm add @agenthub/sdk` |

### 2.5 Governance Guard (治理防护)

| 项目 | 描述 |
|------|------|
| 能力 | 实时注入检测、可插拔规则引擎 (FP < 1%)、不可变审计追踪、block/audit-only 双模式 |
| 配置 | `injectionGuard.enabled: true` (默认 `false`) |
| 目录 | `src/server/guard/` |

---

## 3. 兼容性说明

| 关注点 | 兼容状态 |
|--------|---------|
| **V9 API 路由/页面** | 完全不变 — 所有现有路由、页面、SSE 连接不受影响 |
| **V9 数据** | 完全兼容 — 现有表结构不变；V10 仅新增表 (`trace_spans`, `traces`, `prompt_proposals`) 或在新列上扩展 (`agents.selfImprove`) |
| **V9 商业循环** | Federation、Metering、Settlement、Reputation 流程未改动 |
| **V9 配置** | 所有现有环境变量、配置文件保持生效 |
| **V9 E2E 测试** | 必须全部通过后方可合并 V10 代码 |
| **V9 维护分支** | `develop/v9` 继续作为 V9 维护 lane；V10 定期从 V9 merge forward |

---

## 4. 升级步骤

### 4.1 前置检查

- [ ] 确认当前运行版本为 V9 GA (`v9.0.0-post4` 或更高)
- [ ] 备份数据库 (SQLite 文件或 PostgreSQL dump)
- [ ] 确认有可回滚的 V9 部署快照

### 4.2 拉取 & 安装

```bash
git checkout develop/v10
git pull origin develop/v10
pnpm install
```

### 4.3 数据库迁移

如果使用 PostgreSQL，运行 Schema 增量更新：

```bash
pnpm db:push
```

如果使用 SQLite，V10 启动时自动应用新表创建 (Drizzle ORM 自动处理)。

> **注意**: 此操作为纯新增 — 不修改任何现有表。

### 4.4 构建

```bash
pnpm build
```

### 4.5 启动 & 验证

```bash
pnpm start
```

启动后确认：
- V9 所有功能正常运行
- 新 API 端点仅在 feature flag 启用时生效
- 查看 `http://localhost:3000/api/health` 确认服务健康

### 4.6 按需启用 V10 功能

编辑配置文件或环境变量：

```env
# Mesh
MESH_ENABLED=true                # 默认 false

# Self-Improvement
SELF_IMPROVE_ENABLED=true        # 默认 false

# Governance Guard
INJECTION_GUARD_ENABLED=true     # 默认 false

# Observability (可选)
OBSERVABILITY_ENABLED=true       # 默认 false
```

> **建议**: 先在 staging 环境逐个启用测试，再推至生产。

---

## 5. 回滚路径

### 5.1 快速回滚 (如保留 V9 部署)

直接切换回 V9 部署即可：

```bash
# 停止 V10 实例
# 恢复 V9 部署 (Docker/原生进程)
# 确认 V9 运行正常
```

### 5.2 数据回滚 (如已运行 V10 schema 迁移)

**SQLite**: 删除 V10 新增表即可：

```sql
DROP TABLE IF EXISTS trace_spans;
DROP TABLE IF EXISTS traces;
DROP TABLE IF EXISTS prompt_proposals;
```

**PostgreSQL**: 同上 SQL + 如有新列则 `ALTER TABLE ... DROP COLUMN`：

```sql
DROP TABLE IF EXISTS trace_spans;
DROP TABLE IF EXISTS traces;
DROP TABLE IF EXISTS prompt_proposals;
ALTER TABLE agents DROP COLUMN IF EXISTS self_improve;
ALTER TABLE agent_skills DROP COLUMN IF EXISTS parent_skill_id;
ALTER TABLE agent_skills DROP COLUMN IF EXISTS version;
```

> V10 新列命名遵循 `sqliteTable` 惯例，回滚前请确认实际列名。

### 5.3 回滚验证

- [ ] V9 所有 API 正常响应
- [ ] V9 前端页面正常渲染
- [ ] V9 数据库查询正常
- [ ] 商业循环 (Federation/Metering/Settlement) 无数据丢失

---

## 6. 常见问题

| 问题 | 回答 |
|------|------|
| **V10 会修改我的 V9 数据吗？** | 不会。V10 只读 V9 数据，不修改现有行或表结构 |
| **我需要启用所有 V10 功能吗？** | 不需要。所有功能默认关闭，按需启用 |
| **启用 Mesh 需要什么网络条件？** | 实例间需要在同一网络可达 (mDNS) 或配置注册表地址 |
| **SDK 会影响现有 Agent 吗？** | 不影响。SDK 是辅助构建工具，现有 Agent 定义完全兼容 |
| **Self-Improvement 需要审批吗？** | 是。所有 Agent 自修改行为通过 PAAC 审批门禁控制 |
| **V9 Helm Chart 还能用吗？** | 能。V10 在 V9 Chart 上扩展，不破坏现有部署配置 |
| **升级后发现性能下降怎么办？** | 关闭所有 feature flag 即可恢复 V9 行为；如仍有问题，按回滚路径操作 |

---

## 7. 参考链接

- [V10 RFC](./v10-rfc.md)
- [V10 Pre-RFC](./v10-pre-rfc.md)
- [V10 POC 决策记录](./v10-poc-decision-record.md)
- [V10 RC 门禁清单](./v10-rc-checklist.md)
- [V9 RFC](../v9/v9-rfc.md)
