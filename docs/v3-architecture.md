# V3 Architecture — Production Infrastructure

> **版本:** v3.0.0
> **最后更新:** 2026-07-07
> **状态:** GA

---

## 目录

1. [8 层架构总览](#1-8-层架构总览)
2. [V3 增量组件详解](#2-v3-增量组件详解)
3. [双数据库适配器设计](#3-双数据库适配器设计)
4. [权限模型: RBAC](#4-权限模型-rbac)
5. [架构决策记录](#5-架构决策记录)

---

## 1. 8 层架构总览

AgentHub V3 采用 8 层架构，在 V2 基础上新增了认证、队列、组织隔离三层。

```
┌──────────────────────────────────────────────────────────────┐
│  1. UI Layer (React 19 / Next.js 16)                         │
│      ├─ 组织切换器 (org-switcher)         ← V3 新增         │
│      ├─ RBAC 权限管理面板                  ← V3 新增         │
│      ├─ Org Audit Timeline                 ← V3 新增         │
│      └─ [V2: Agent 管理、审批中心、任务图谱]                  │
├──────────────────────────────────────────────────────────────┤
│  2. API Layer (Next.js API Routes / Server Actions)          │
│      ├─ Auth.js middleware (session guard)  ← V3 新增         │
│      ├─ Org Scope middleware               ← V3 新增         │
│      ├─ RBAC enforcement middleware        ← V3 新增         │
│      └─ [V2: 任务、审批、审计 API]                            │
├──────────────────────────────────────────────────────────────┤
│  3. Auth Layer (Auth.js / NextAuth v5)     ← V3 新增全层     │
│      ├─ GitHub OAuth Provider                                 │
│      ├─ Credentials Provider (local mode)                     │
│      ├─ JWT Session Management                                │
│      └─ Drizzle Adapter (auth_users/accounts/sessions)        │
├──────────────────────────────────────────────────────────────┤
│  4. Queue Layer (BullMQ)                   ← V3 新增全层     │
│      ├─ agent-run queue                                       │
│      ├─ tool-exec queue                                       │
│      ├─ export-job queue                                      │
│      ├─ webhook-deliver queue                                 │
│      └─ Dead Letter Queue (DLQ)                               │
├──────────────────────────────────────────────────────────────┤
│  5. Service Layer                                             │
│      ├─ Org Scope Service                  ← V3 新增         │
│      ├─ Permission Service (RBAC)          ← V3 新增         │
│      ├─ Queue Service                      ← V3 新增         │
│      ├─ Auth Service                       ← V3 新增         │
│      └─ [V2: Agent 调度、审批引擎、审计]                      │
├──────────────────────────────────────────────────────────────┤
│  6. Data Adapter Layer (DbAdapter)          ← V3 重构        │
│      ├─ SqliteDbAdapter   (better-sqlite3)                    │
│      └─ PostgresDbAdapter (postgres.js)                       │
├──────────────────────────────────────────────────────────────┤
│  7. Database Layer                                            │
│      ├─ SQLite (better-sqlite3)            [本地/桌面/CI]     │
│      └─ PostgreSQL 16+                     [生产部署]  ← V3   │
├──────────────────────────────────────────────────────────────┤
│  8. Infrastructure Layer                   ← V3 新增全层     │
│      ├─ Docker Compose (app + postgres + redis)               │
│      ├─ Docker (multistage build)                             │
│      └─ Redis 7+ (BullMQ 后端)                                │
└──────────────────────────────────────────────────────────────┘
```

---

## 2. V3 增量组件详解

### 2.1 Auth Layer — Auth.js / NextAuth v5

**配置位置**: `src/server/auth/auth-config.ts`

**Provider 结构**:

```
Auth.js (NextAuth v5)
├── GitHub Provider (生产环境)
│   ├── GITHUB_CLIENT_ID
│   └── GITHUB_CLIENT_SECRET
├── Credentials Provider (本地开发)
│   └── email = dev@localhost (默认)
├── JWT Strategy
│   ├── AUTH_SECRET (签名密钥)
│   └── callbacks: jwt → session (注入 userId, orgId, role)
└── Drizzle PostgreSQL Adapter
    ├── auth_users
    ├── auth_accounts
    ├── auth_sessions
    └── verification_tokens
```

**数据流**:

```
用户 → 登录页面 → GitHub OAuth → 回调 → JWT 签发 →
NextAuth middleware → session.user (id, orgId, role) →
下游服务通过 session.user 做权限校验
```

### 2.2 Queue Layer — BullMQ

**配置位置**: `src/server/queue/queue-service.ts`

**四类队列**:

| 队列名称 | 用途 | 优先级 | 并发数 |
|---------|------|--------|--------|
| `agent-run` | Agent 执行任务 | 高 | 5 (默认) |
| `tool-exec` | 工具执行任务 | 中 | 5 (默认) |
| `export-job` | 数据导出任务 | 低 | 2 (默认) |
| `webhook-deliver` | Webhook 投递 | 中 | 3 (默认) |

**连接配置**:

```typescript
const DEFAULT_REDIS = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  db: Number(process.env.REDIS_DB) || 0,
}
```

**重试策略**: 指数退避，`attempts × 2000ms`，上限 30 秒。

**Worker 生命周期**:

```
app.init()
  → queueService.startWorker('agent-run')
  → Worker listens on Redis
  → Job arrives → processRunJob(job)
  → on('completed') → log
  → on('failed') → handleFailedJob → DLQ
```

### 2.3 Organization / RBAC Layer

**配置位置**:
- Schema: `src/db/org-schema.ts`
- Middleware: `src/server/org/org-scope.ts`
- Permissions: `src/server/authz/permission-service.ts`

**数据表**:

```sql
organizations
├── id (text, PK)
├── name (text, NOT NULL)
├── slug (text, UNIQUE)
├── owner_id (text, NOT NULL)
├── created_at (timestamp)
└── updated_at (timestamp)

organization_members
├── id (text, PK)
├── org_id (text, FK → organizations.id, CASCADE)
├── user_id (text, NOT NULL)
├── role (enum: owner|admin|member|viewer)
└── joined_at (timestamp)
```

**Org Scope 中间件流程**:

```
API 请求
  → requireOrgAccess(db, userId, orgId, resource?, action?)
    → 查询 organization_members
    → 未找到成员 → 401 OrgAccessError
    → 找到成员 → 获取 role
    → 需要权限校验 → hasPermission(role, resource, action)
      → 无权限 → 403 OrgAccessError
    → 通过 → 继续处理
```

### 2.4 Docker Compose 部署

**配置文件**: `docker-compose.v3.yml`

**服务拓扑**:

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   app:3000   │────▶│  postgres:   │     │   redis:     │
│  (Next.js)   │     │   5432       │     │   6379       │
│              │     │  (16-alpine) │     │  (7-alpine)  │
└──────────────┘     └──────────────┘     └──────────────┘
       │                                      │
       ▼                                      ▼
┌──────────────┐                     ┌──────────────┐
│ agenthub-data│                     │  redisdata   │
│ (volume)     │                     │  (volume)    │
└──────────────┘                     └──────────────┘
```

**健康检查链**: app 依赖 postgres.healthy + redis.healthy

---

## 3. 双数据库适配器设计

### 3.1 适配器接口

**配置位置**: `src/db/client.ts`, `db-adapter.ts`

```typescript
interface DbAdapter {
  // 生命周期
  connect(): Promise<void>
  disconnect(): Promise<void>

  // Schema 管理
  bootstrap(): Promise<void>      // SQLite: sync tables; PG: check migration status
  runMigrations(): Promise<void>  // PG only: drizzle-kit migrate

  // 查询
  db: DrizzleDB

  // 事务
  transaction<T>(fn: (tx: DrizzleTx) => Promise<T>): Promise<T>
}
```

### 3.2 实现对比

| 能力 | SqliteDbAdapter | PostgresDbAdapter |
|------|----------------|-------------------|
| Driver | `better-sqlite3` | `postgres.js` |
| Schema | `src/db/schema.ts` (sqliteTable) | `src/db/schema.pg.ts` (pgTable) |
| 迁移 | 自动 bootstrap | Drizzle Kit migrate |
| 连接 | 文件路径 | TCP connection string |
| 并发 | 单写者 | 完整 MVCC |
| 事务 | 同步 | 异步 |
| 连接池 | 不适用 | 支持 (PgBouncer) |
| 设置方式 | 默认 | `DATABASE_URL` 或 `DB_TYPE=postgres` |

### 3.3 选择逻辑

```typescript
function createAdapter(): DbAdapter {
  if (process.env.DB_TYPE === 'postgres' || process.env.DATABASE_URL) {
    return new PostgresDbAdapter(process.env.DATABASE_URL!)
  }
  return new SqliteDbAdapter(DEFAULT_SQLITE_PATH)
}
```

### 3.4 Schema 管理策略

```
SQLite 模式:
  app start → bootstrap() → CREATE TABLE IF NOT EXISTS ... → ready

PostgreSQL 模式:
  app start → check migration status
    → 未迁移 → runMigrations() (drizzle-kit migrate) → ready
    → 已迁移 → ready
```

---

## 4. 权限模型: RBAC

### 4.1 角色层级

```
                    ┌─────────┐
                    │  Owner  │  ← 组织创建者，最高权限
                    └────┬────┘
                         │
                    ┌────▼────┐
                    │  Admin  │  ← 管理成员和设置
                    └────┬────┘
                         │
                    ┌────▼─────┐
                    │  Member  │  ← 参与项目协作
                    └────┬─────┘
                         │
                    ┌────▼─────┐
                    │  Viewer  │  ← 只读访问
                    └──────────┘
```

### 4.2 权限矩阵

| 资源 \ 操作 | Owner | Admin | Member | Viewer |
|------------|-------|-------|--------|--------|
| **Organization** | | | | |
| 查看组织信息 | ✅ | ✅ | ✅ | ✅ |
| 编辑组织信息 | ✅ | ✅ | ❌ | ❌ |
| 删除组织 | ✅ | ❌ | ❌ | ❌ |
| 转移所有权 | ✅ | ❌ | ❌ | ❌ |
| **Member Management** | | | | |
| 查看成员列表 | ✅ | ✅ | ✅ | ✅ |
| 邀请成员 | ✅ | ✅ | ❌ | ❌ |
| 移除成员 | ✅ | ✅ | ❌ | ❌ |
| 修改角色 | ✅ | ✅ | ❌ | ❌ |
| **Project** | | | | |
| 查看项目 | ✅ | ✅ | ✅ | ✅ |
| 创建项目 | ✅ | ✅ | ✅ | ❌ |
| 编辑项目 | ✅ | ✅ | ✅ | ❌ |
| 删除项目 | ✅ | ✅ | ❌ | ❌ |
| **Agent** | | | | |
| 查看 Agent | ✅ | ✅ | ✅ | ✅ |
| 创建 Agent | ✅ | ✅ | ✅ | ❌ |
| 修改 Agent | ✅ | ✅ | ✅ | ❌ |
| 删除 Agent | ✅ | ✅ | ❌ | ❌ |
| **Settings** | | | | |
| 查看设置 | ✅ | ✅ | ❌ | ❌ |
| 修改设置 | ✅ | ✅ | ❌ | ❌ |

### 4.3 权限校验实现

```typescript
// src/server/authz/permission-service.ts
type OrgRole = 'owner' | 'admin' | 'member' | 'viewer'
type Resource = 'org' | 'member' | 'project' | 'agent' | 'setting'
type Action = 'create' | 'read' | 'update' | 'delete' | 'manage'

const PERMISSION_MATRIX: Record<OrgRole, Record<Resource, Action[]>> = {
  owner:   { org: ['read','update','delete','manage'], member: ['create','read','update','delete'], project: ['create','read','update','delete'], agent: ['create','read','update','delete'], setting: ['read','update'] },
  admin:   { org: ['read','update'], member: ['create','read','update','delete'], project: ['create','read','update','delete'], agent: ['create','read','update','delete'], setting: ['read','update'] },
  member:  { org: ['read'], member: ['read'], project: ['create','read','update'], agent: ['create','read','update'], setting: [] },
  viewer:  { org: ['read'], member: ['read'], project: ['read'], agent: ['read'], setting: [] },
}

function hasPermission(role: OrgRole, resource: Resource, action: Action): boolean {
  return PERMISSION_MATRIX[role][resource].includes(action)
}
```

---

## 5. 架构决策记录

详细的 ADR 请参见 [V3 Architecture ADR](v3-architecture-adr.md):

| ADR | 决策 | 状态 |
|-----|------|------|
| ADR-001 | PostgreSQL 作为生产数据库 | ✅ 已采纳 |
| ADR-002 | SQLite 保留为本地模式 | ✅ 已采纳 |
| ADR-003 | 双数据库适配器 db-adapter.ts | ✅ 已采纳 |
| ADR-004 | 分阶段灰度 Feature Flag | ✅ 已采纳 |

---

## 配置参考

### 环境变量汇总

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `DB_TYPE` | `sqlite` | 数据库类型 (`sqlite` / `postgres`) |
| `DATABASE_URL` | — | PostgreSQL 连接串 |
| `REDIS_URL` | `redis://localhost:6379` | Redis 连接串 |
| `AUTH_SECRET` | — | JWT 签名密钥 |
| `GITHUB_CLIENT_ID` | — | GitHub OAuth App ID |
| `GITHUB_CLIENT_SECRET` | — | GitHub OAuth App Secret |
| `BULLMQ_CONCURRENCY` | `5` | Worker 并发数 |
| `REDIS_HOST` | `localhost` | Redis 主机 |
| `REDIS_PORT` | `6379` | Redis 端口 |
| `REDIS_PASSWORD` | — | Redis 密码 |
| `REDIS_DB` | `0` | Redis 数据库编号 |
