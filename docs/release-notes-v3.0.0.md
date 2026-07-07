# AgentHub v3.0.0 Release Notes

> **发布日期:** 2026-07-07
> **版本:** v3.0.0
> **状态:** GA (General Availability)

---

## 概述

AgentHub v3.0.0 是 AgentHub 平台的第三个大版本，标志着从本地单用户桌面应用向**生产部署就绪的多用户平台**的关键跨越。v3 引入了 PostgreSQL 生产数据库支持、Docker Compose 部署、Auth.js/OIDC 认证、Organization 多租户与 RBAC 权限模型、BullMQ 分布式任务队列等核心基础设施。

---

## V3 新增功能

### 1. PostgreSQL 生产数据库支持

- **生产级数据库引擎**: PostgreSQL 16+ 作为生产数据库，支持完整 MVCC 并发控制
- **双数据库适配器架构**: 统一的 `DbAdapter` 接口抽象 SQLite / PostgreSQL 差异
- **SQLite 保留为本地模式**: 开发环境、桌面端（Electron）、单用户场景继续使用 SQLite，零配置体验不变
- **数据库切换控制**: 通过 `DB_TYPE` 或 `DATABASE_URL` 环境变量控制

```bash
# PostgreSQL 模式
DB_TYPE=postgres DATABASE_URL=postgresql://user:password@host:5432/agenthub

# SQLite 模式（默认）
# 不设置 DB_TYPE 或 DB_TYPE=sqlite
```

### 2. Docker Compose 生产部署

- **三服务架构**: `app` (Next.js) + `postgres` (16-alpine) + `redis` (7-alpine)
- **多阶段构建**: 基于 `Dockerfile` 的优化多阶段构建（deps → build → runner）
- **健康检查**: 三个服务均配置健康检查，app 依赖 postgres 和 redis 就绪后才启动
- **持久化卷**: 数据目录、PostgreSQL 数据、Redis 数据使用独立 Docker volumes
- **环境变量驱动**: 完整 `.env.example.v3` 配置文件模板

```bash
docker compose -f docker-compose.v3.yml --env-file .env up -d
```

### 3. Auth.js / OIDC 登录

- **双 Provider 策略**: GitHub OAuth + Credentials (local mode 回退)
- **JWT 会话管理**: 使用 Auth.js (NextAuth v5) JWT 策略，自定义 callbacks 注入 userId、orgId、role
- **Drizzle 数据库适配**: 完整 Auth.js 数据表 (`auth_users`, `auth_accounts`, `auth_sessions`, `verification_tokens`)
- **开发友好**: 本地模式自动以 `dev@localhost` 登录，无需外部 OAuth 配置

### 4. Organization 多租户与 RBAC

- **组织模型**: 支持创建组织（Organization），每个组织拥有独立的成员和资源
- **四层角色体系**:

| 角色 | 权限级别 | 说明 |
|------|---------|------|
| **Owner** | 最高 | 组织创建者，拥有全部管理权限和删除权限 |
| **Admin** | 高 | 管理成员、设置、项目 |
| **Member** | 中 | 参与项目协作、创建和编辑资源 |
| **Viewer** | 低 | 只读访问，查看项目和资源 |

- **权限矩阵**: `permission-service.ts` 统一权限校验，`org-scope.ts` 提供作用域中间件
- **数据隔离**: 所有资源通过 `orgId` 字段实现多租户数据隔离

### 5. BullMQ 分布式任务队列

- **四类队列**: `agent-run` / `tool-exec` / `export-job` / `webhook-deliver`
- **Worker 模式**: 懒加载 Worker，支持配置并发数和指数退避重试
- **任务状态追踪**: 支持查询任务状态（等待、活跃、完成、失败）
- **死信队列 (DLQ)**: 失败任务自动进入死信处理流程
- **优雅关闭**: 支持 `close()` 方法安全关闭所有队列和 Worker

```typescript
// 添加任务
await queueService.addJob('agent-run', { agentId: '...', task: '...' })

// 启动 Worker
queueService.startWorker('agent-run')
```

### 6. Team Workspace（团队工作空间）

- 组织级工作空间，支持团队成员共享 Agent、项目、产物
- 基于 `orgId` 的资源归属和访问控制
- 团队成员可实时查看项目进度和任务状态

### 7. Org Audit（组织级审计）

- 组织级审计导出能力，支持审计日志按组织筛选
- 审计时间线组件 `org-audit-timeline.tsx`
- 事件流包含组织范围内的操作记录

---

## V3 架构变化

### 8 层架构图（V3 增量）

| 层 | V2 组件 | V3 新增 |
|----|---------|--------|
| **UI Layer** | React 19, Next.js 16 | 组织切换器、RBAC UI |
| **API Layer** | Next.js API Routes | Auth.js middlewares |
| **Auth Layer** | — | Auth.js / OIDC |
| **Queue Layer** | — | BullMQ |
| **Service Layer** | Agent 调度、审批 | Org Scope, RBAC enforcement |
| **Data Adapter** | SQLite only | DbAdapter (双数据库) |
| **Database** | SQLite (better-sqlite3) | PostgreSQL 16+ |
| **Infrastructure** | Local dev | Docker Compose, Redis |

### 双数据库适配器设计

```
┌────────────────────────────────────────┐
│           Application Code             │
├────────────────────────────────────────┤
│           DbAdapter Interface          │
│  + connect() + disconnect()            │
│  + bootstrap() + runMigrations()       │
│  + db: DrizzleDB + transaction()       │
├──────────────────┬─────────────────────┤
│  SqliteDbAdapter │  PostgresDbAdapter  │
│  (better-sqlite3)│  (postgres.js)      │
├──────────────────┴─────────────────────┤
│  SQLite / Drizzle ORM / PG Drizzle     │
└────────────────────────────────────────┘
```

### 权限模型

**RBAC 角色继承关系**: `Viewer ← Member ← Admin ← Owner`

```
Owner  →  所有权限 + 删除组织 + 转移所有权
Admin  →  管理成员 + 管理设置 + 所有 Member 权限
Member →  创建项目 + 编辑资源 + 所有 Viewer 权限
Viewer →  查看项目 + 查看资源 + 查看成员
```

---

## V2 → V3 升级向导

1. **备份当前 SQLite 数据库** — 备份 `.agenthub-data/agenthub.db`
2. **创建 PostgreSQL 数据库** — 确保 PostgreSQL 16+ 可用
3. **运行迁移脚本** — 执行 `MODE=apply` 迁移
4. **验证迁移结果** — 执行 `MODE=verify` 验证
5. **切换到 PostgreSQL** — 设置 `DB_TYPE=postgres` 和 `DATABASE_URL`
6. **启动应用** — `docker compose up -d` 或 `pnpm dev`

> **详细升级指南**: 请参见 [Upgrade Guide: V2 → V3](upgrade-v2-to-v3.md)

---

## 功能开关 (V3 Feature Flags)

所有 V3 功能默认关闭，通过环境变量 `AGENTHUB_V3_FEATURES` 控制:

| Flag | 功能 | 默认 | 阶段 |
|------|------|------|------|
| `postgresMode` | PostgreSQL 生产数据库 | off | WP-A |
| `dockerDeployMode` | Docker Compose 部署 | off | WP-B |
| `oidcAuth` | OIDC 身份认证 | off | WP-B |
| `organizationModel` | 组织 / 团队模型 | off | WP-C |
| `rbacEnforcement` | RBAC 权限控制 | off | WP-C |
| `postgresRls` | PostgreSQL Row-Level Security | off | WP-C |
| `bullmqRuntime` | BullMQ 任务队列 | off | WP-D |
| `distributedWorker` | 分布式 Worker 节点 | off | WP-D |
| `teamWorkspace` | 团队工作空间 | off | WP-E |
| `orgAuditExport` | 组织级审计导出 | off | WP-E |

---

## 已知限制

1. **PostgreSQL 仍为实验性支持** — 虽已通过 GA，但仍建议在小规模生产环境中先行验证
2. **OIDC 目前仅 GitHub OAuth** — 计划后续版本增加 Google、Microsoft、自定义 OIDC Provider 支持
3. **BullMQ 需要 Redis 实例** — 部署时需额外配置 Redis 7+
4. **组织功能在单用户模式下不可用** — 组织功能需要 PostgreSQL + OIDC 组合使用
5. **迁移工具目前不支持增量同步** — 迁移脚本为一次性全量迁移
6. **双向同步暂不支持** — 数据从 SQLite → PostgreSQL 迁移后，不支持自动同步回 SQLite
7. **RBAC 前端的角色管理 UI 待完善** — 当前可通过 API 或数据库直接管理成员角色

---

## 后续路线图

### P1 (v3.1)
- 更多 OIDC Provider 支持（Google、Microsoft）
- RBAC 管理 UI 面板
- 组织级仪表盘和用量统计

### P2 (v3.2+)
- PostgreSQL Row-Level Security 完整实现
- 跨组织资源分享
- 增量数据同步（SQLite ↔ PostgreSQL）
- Kubernetes Helm Chart

### P3 (v4.0)
- 多区域部署
- 数据分片
- 企业 SSO (SAML)
- 审计日志长期归档

---

## 反馈渠道

- **GitHub Issues**: [项目 Issues](https://github.com/bitdance/agenthub/issues)
- **内部讨论**: AgentHub 团队飞书群
- **文档目录**: `docs/` 下的架构决策记录和操作指南

---

## 验证命令

```bash
# 单元测试
pnpm test

# 类型检查
pnpm typecheck

# 代码检查
pnpm lint

# Docker Compose 部署验证
docker compose -f docker-compose.v3.yml --env-file .env config

# PostgreSQL 迁移 dry-run
MODE=dry-run PG_CONNECTION_STRING=postgresql://... tsx scripts/migrate-sqlite-to-postgres.ts
```
