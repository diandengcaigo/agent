# V3 Architecture Decisions — Production Database

> Phase 0 Baseline + WP-A 数据库生产化架构决策记录。
> 状态: 已采纳 · 2026-07-07

---

## ADR-001: PostgreSQL 作为生产数据库

**状态**: 已采纳  
**关联**: `drizzle.pg.config.ts` · `src/db/schema.pg.ts` · `scripts/migrate-sqlite-to-postgres.ts`

### 上下文

AgentHub V2 使用 SQLite（`better-sqlite3` + `drizzle-orm/better-sqlite3`）作为唯一数据库。SQLite 在单用户、桌面端场景下运行良好，但无法满足生产部署的需求：

- 并发写入存在单写者瓶颈（即使 WAL 模式也只能支持读并发）
- 缺少细粒度行级权限控制（Row-Level Security）
- 连接数受限，不适合多工作节点 / 多服务架构
- 无法利用托管数据库的备份、故障切换、连接池等能力

### 决策

在生产部署中默认使用 **PostgreSQL 16+** 作为主数据库。具体策略：

1. **Schema 独立** — 创建 `src/db/schema.pg.ts` 使用 `pgTable`（`drizzle-orm/pg-core`），与 SQLite 的 `sqliteTable` schema 平行维护。
2. **迁移脚本** — `scripts/migrate-sqlite-to-postgres.ts` 支持从现有 SQLite 数据库迁移到 PostgreSQL。
3. **连接管理** — 使用 `postgres.js`（轻量级 PostgreSQL 客户端）以及 `drizzle-orm/postgres-js` driver。

### 后果

**正面**:
- 完整 MVCC 并发控制，支持多连接并行读写
- 可利用 PostgreSQL Row-Level Security 实现多租户隔离
- 支持连接池（PgBouncer）、流复制、时间点恢复
- 与行业标准生产基础设施一致

**负面**:
- 需要外部数据库服务（自建或托管），增加运维复杂度
- 开发环境仍需 SQLite 以保持零配置体验
- 需同时维护两套 schema 定义（`sqliteTable` + `pgTable`）
- 现有用户数据需要迁移流程

---

## ADR-002: SQLite 保留为本地模式

**状态**: 已采纳  
**关联**: `src/db/schema.ts` · `src/db/client.ts`

### 上下文

AgentHub 桌面应用（Electron）和本地开发环境需要零配置、无外部依赖的数据库方案。SQLite 在这方面具有不可替代的优势。

### 决策

**SQLite 继续作为默认的本地数据库引擎**，在以下场景中使用：
1. Electron 桌面应用打包分发
2. 本地开发（`pnpm dev`）
3. CI / 单元测试（vitest）
4. 单用户个人使用

`DATABASE_URL` 环境变量控制数据库选择：
- 未设置 `DATABASE_URL` → SQLite（默认）
- 设置 `DATABASE_URL` → PostgreSQL

### 后果

**正面**:
- 保持零配置开发体验
- 桌面端用户不受影响
- 测试无需外部服务

**负面**:
- 需维护两套 schema 定义，增加代码量
- 部分 PostgreSQL 特定功能（如 RLS、JSONB 高级查询）在开发中无法测试
- 迁移脚本需处理 SQLite 到 PostgreSQL 的数据类型差异

---

## ADR-003: 双数据库适配器 db-adapter.ts

**状态**: 已采纳  
**关联**: `src/db/client.ts` · `db-adapter.ts` · `src/config/v3-features.ts`

### 上下文

不同部署模式需要不同的数据库行为。SQLite 模式下需要 bootstrap 自动建表；PostgreSQL 模式下需要 Drizzle Kit 管理迁移。此外，查询构建、事务处理、连接池管理等行为也存在差异。

### 决策

创建 **双数据库适配器** 抽象层（`db-adapter.ts`），统一以下接口：

```typescript
interface DbAdapter {
  // 数据库连接
  connect(): Promise<void>
  disconnect(): Promise<void>

  // Schema 管理
  bootstrap(): Promise<void>    // SQLite: 同步建表; PG: 验证连接 + 检查迁移状态
  runMigrations(): Promise<void> // PG only: 运行 drizzle-kit migrate

  // 查询（透传 drizzle-orm）
  db: DrizzleDB

  // 事务
  transaction<T>(fn: (tx: DrizzleTx) => Promise<T>): Promise<T>
}
```

实现分两种：
- `SqliteDbAdapter` — 现有行为的封装
- `PostgresDbAdapter` — PG 专用实现

### 后果

**正面**:
- 统一数据库操作接口，业务代码无需关心底层数据库
- 新增数据库类型（如 MySQL）时可复用适配器模式
- 简化测试（可 mock 适配器）

**负面**:
- 增加一层抽象，可能影响热路径性能
- 部分数据库特性需要 `instanceof` 检查或类型守卫

---

## ADR-004: 分阶段灰度 Feature Flag

**状态**: 已采纳  
**关联**: `src/config/v3-features.ts` · `src/config/features.ts`

### 上下文

V3 生产化涉及多项重大变更（PostgreSQL、Docker 部署、OIDC 认证、组织模型、RBAC、RLS、分布式 Worker 等）。这些变更不能一次性上线，需要分阶段灰度，并允许通过环境变量或功能开关控制。

### 决策

在 `src/config/` 中创建独立的 **V3 Feature Flag** 系统：

```typescript
type V3FeatureFlag =
  | 'postgresMode'          // PostgreSQL 作为生产数据库
  | 'dockerDeployMode'      // Docker Compose / Kubernetes 部署
  | 'oidcAuth'              // OIDC 身份认证
  | 'organizationModel'     // 组织 / 团队模型
  | 'rbacEnforcement'       // 基于角色的访问控制
  | 'postgresRls'           // PostgreSQL Row-Level Security
  | 'bullmqRuntime'         // BullMQ 任务队列
  | 'distributedWorker'     // 分布式 Worker 节点
  | 'teamWorkspace'         // 团队工作空间
  | 'orgAuditExport'        // 组织级审计导出
```

**默认所有 V3 功能关闭（`false`）**。通过环境变量 `AGENTHUB_V3_FEATURES` 或代码层覆盖按需开启。

与现有 V1/V2 Feature Flag（`src/config/features.ts`）的关系：
- V1/V2 flags 控制**前端 UI + 功能路由**
- V3 flags 控制**后端基础设施 + 安全模式**
- 两者互不冲突，可独立启用

灰度阶段规划：

| 阶段 | Flags | 目标 |
|------|-------|------|
| Phase 0 (基线) | — | 全表 PG schema + 迁移脚本 |
| WP-A | `postgresMode` | PG 双数据库适配器 + CI 验证 |
| WP-B | `dockerDeployMode`, `oidcAuth` | Docker Compose + OIDC |
| WP-C | `organizationModel`, `rbacEnforcement`, `postgresRls` | 多租户 + RBAC |
| WP-D | `bullmqRuntime`, `distributedWorker` | 分布式任务队列 |
| WP-E | `teamWorkspace`, `orgAuditExport` | 团队协作 + 审计导出 |

### 后果

**正面**:
- 细粒度控制各功能上线节奏
- 可独立回滚单个功能
- 环境变量开关方便 CI/CD 分环境测试
- 与现有 Feature Flag 系统解耦

**负面**:
- 新增配置维度，调试时需检查多重 flag 状态
- 需要 Flags 组合验证测试
