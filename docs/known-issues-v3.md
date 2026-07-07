# AgentHub V3 GA — 已知问题与限制

> **版本:** v3.0.0
> **最后更新:** 2026-07-07
> **状态:** GA — 已知问题追踪

---

## 目录

- [1. PostgreSQL 仍为实验性支持](#1-postgresql-仍为实验性支持)
- [2. OIDC 目前仅 GitHub OAuth](#2-oidc-目前仅-github-oauth)
- [3. BullMQ 需要 Redis 实例](#3-bullmq-需要-redis-实例)
- [4. 组织功能在单用户模式下不可用](#4-组织功能在单用户模式下不可用)
- [5. 迁移工具不支持增量同步](#5-迁移工具不支持增量同步)
- [6. 不支持 PostgreSQL → SQLite 反向同步](#6-不支持-postgresql--sqlite-反向同步)
- [7. RBAC 前端管理 UI 不完整](#7-rbac-前端管理-ui-不完整)
- [8. Docker 部署的 SSL/TLS 需自行配置](#8-docker-部署的-ssltls-需自行配置)
- [9. Worker 分布式多节点部署未完善](#9-worker-分布式多节点部署未完善)
- [10. Auth 会话跨容器共享问题](#10-auth-会话跨容器共享问题)
- [11. Drizzle Kit 双配置管理](#11-drizzle-kit-双配置管理)
- [12. PostgreSQL Row-Level Security 未完整实现](#12-postgresql-row-level-security-未完整实现)

---

## 1. PostgreSQL 仍为实验性支持

**Issue:** 虽然 PostgreSQL 支持已通过 GA，但在以下场景中仍需谨慎:

- 大规模并发访问（100+ 并发用户）
- 跨区域部署
- 数据库水平扩展

**Status:** 🟡 已实现，建议小规模生产验证

| 场景 | 建议 | 原因 |
|------|------|------|
| 小团队 (< 10 用户) | ✅ 建议使用 | 已验证稳定 |
| 中等团队 (10-50 用户) | ✅ 建议使用 | 需要监控 |
| 大规模 (> 50 用户) | ⚠️ 谨慎评估 | 需要更多性能测试 |

**Workaround:** 建议先从单用户/SQLite 模式开始，逐步验证 PostgreSQL 的稳定性和性能。

---

## 2. OIDC 目前仅 GitHub OAuth

**Issue:** V3 GA 仅内置了 GitHub OAuth Provider。其他常见的 OIDC Provider 尚未实现:

| Provider | 状态 | 计划版本 |
|----------|------|---------|
| ✅ GitHub | 已实现 | v3.0.0 |
| ⏳ Google | 计划中 | v3.1 |
| ⏳ Microsoft Azure AD | 计划中 | v3.1 |
| ⏳ GitLab | 计划中 | v3.1 |
| ⏳ 自定义 OIDC | 计划中 | v3.2 |
| ❌ SAML | 待评估 | v4.0 |

**Status:** 🟡 已实现 GitHub，其他 Provider 计划中

**Workaround:**

```typescript
// 如需自定义 Provider，可在 auth-config.ts 中添加
// 参考 NextAuth.js 文档添加其他 Provider
import Google from 'next-auth/providers/google'

providers: [
  GitHub,
  Google,    // 自行添加
  Credentials({ ... }),
]
```

---

## 3. BullMQ 需要 Redis 实例

**Issue:** BullMQ 任务队列依赖 Redis 7+ 作为后端存储。在以下场景中需要额外注意:

**Status:** 🟡 已实现，但依赖外部 Redis

| 问题 | 说明 |
|------|------|
| **额外依赖** | 部署时必须同时运行 Redis 实例 |
| **资源消耗** | Redis 需要独立的内存分配 |
| **高可用** | 生产环境建议 Redis 主从/集群部署 |
| **数据持久化** | 默认内存模式，需配置 RDB/AOF 持久化 |
| **连接安全** | Redis 默认无认证，需要配置密码 |

**Workaround:**

```bash
# 开发/测试环境: 使用 Docker 启动 Redis
docker run -d --name agenthub-redis -p 6379:6379 redis:7-alpine

# 生产环境: 配置 Redis 密码和持久化
docker run -d --name agenthub-redis \
  -p 6379:6379 \
  -v redis-data:/data \
  redis:7-alpine redis-server \
  --requirepass your-redis-password \
  --appendonly yes
```

**无 Redis 的运行限制:**

如果 Redis 不可用，以下功能将受限:

- 异步 Agent 执行队列
- 延迟/定时任务
- Webhook 投递
- 导出作业

但**核心应用功能**（对话、项目管理、审批）仍可在 SQLite 模式下正常工作。

---

## 4. 组织功能在单用户模式下不可用

**Issue:** 组织（Organization）和 RBAC 功能的设计依赖于以下 V3 组件组合:

| 必要条件 | 原因 |
|---------|------|
| ✅ PostgreSQL | 多表关联和外键约束 |
| ✅ Auth.js / OIDC | 用户身份认证 |
| ✅ Auth Schema | auth_users 表 |
| ❌ SQLite | 不支持 |

**Status:** 🔴 设计限制，非 bug

**影响范围:**

| 功能 | SQLite 模式 | PostgreSQL 模式 |
|------|------------|----------------|
| 组织创建 | ❌ 不可用 | ✅ 可用 (需开启 feature flag) |
| 成员管理 | ❌ 不可用 | ✅ 可用 |
| RBAC 权限控制 | ❌ 不可用 | ✅ 可用 (需开启 feature flag) |
| 组织切换器 | ❌ 隐藏 | ✅ 显示 |
| Org Audit | ❌ 不可用 | ✅ 可用 |

**Workaround:**

如果你在单用户模式下需要多用户协作:

1. 切换到 PostgreSQL 模式（参见 [PostgreSQL Migration Guide](postgres-migration-guide.md)）
2. 配置 OIDC（参见 [Auth/OIDC Configuration](auth-oidc-configuration.md)）
3. 启用 `organizationModel` 和 `rbacEnforcement` feature flags

---

## 5. 迁移工具不支持增量同步

**Issue:** 迁移脚本 `migrate-sqlite-to-postgres.ts` 设计为**一次性全量迁移**:

| 场景 | 支持 | 说明 |
|------|------|------|
| 首次全量迁移 | ✅ 支持 | 读取 SQLite 全部数据写入 PG |
| 重复迁移（幂等） | ✅ 支持 | `ON CONFLICT DO NOTHING` 保证 |
| 增量同步新数据 | ❌ 不支持 | 需要手动重新 run apply |
| 双向同步 | ❌ 不支持 | PG → SQLite 不可用 |
| 实时同步 | ❌ 不支持 | 无 CDC (Change Data Capture) 机制 |

**Status:** 🟡 可用但有局限

**Workaround:**

```bash
# 如果需要增量同步，重新运行 apply（幂等）
PG_CONNECTION_STRING="..." MODE=apply pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts

# 注意: 这会在 PG 中跳过已存在的记录（ON CONFLICT DO NOTHING）
# 新记录会被添加，但已修改的记录不会被更新
```

---

## 6. 不支持 PostgreSQL → SQLite 反向同步

**Issue:** 迁移流程是单向的 (SQLite → PostgreSQL)。如果 PostgreSQL 中的数据发生变更（例如通过 OIDC 登录创建的用户、组织中新建的项目），这些变更无法自动同步回 SQLite。

**Status:** 🔴 已知限制

**影响:**

- 切换到 PostgreSQL 后，SQLite 数据库不会自动更新
- 回滚到 SQLite 模式可能丢失 PostgreSQL 中新增的数据
- 双模式同���运行可能导致数据不一致

**Workaround:**

1. **如果计划回滚**: 在回滚前从 PostgreSQL 导出数据，手动整理后导入 SQLite
2. **长期使用**: 确定数据库模式后不要再切换
3. **开发/测试**: 建议开发使用 SQLite，测试和生产使用 PostgreSQL，不要混用

---

## 7. RBAC 前端管理 UI 不完整

**Issue:** RBAC 系统的后端权限校验逻辑已完成，但前端管理 UI 尚未完善:

| 功能 | 后端 | 前端 |
|------|------|------|
| 角色验证 middleware | ✅ 完成 | — |
| Permission service | ✅ 完成 | — |
| Org scope filter | ✅ 完成 | — |
| 组织切换器 | ✅ 完成 | ✅ 完成 |
| 成员邀请 UI | ⚠️ 基础界面 | ⚠️ 基础界面 |
| 角色修改 UI | ❌ 未完成 | ❌ 未完成 |
| 权限矩阵可视化 | ❌ 未完成 | ❌ 未完成 |

**Status:** 🟡 后端完成，前端部分完成

**Workaround:**

```bash
# 直接通过 API 管理成员角色
curl -X PATCH \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"role": "admin"}' \
  http://localhost:3000/api/orgs/org_001/members/mem_002

# 或通过数据库直连
psql -h localhost -U agenthub -d agenthub -c "
UPDATE organization_members SET role = 'admin' WHERE id = 'mem_002';
"
```

---

## 8. Docker 部署的 SSL/TLS 需自行配置

**Issue:** Docker Compose 部署不包含 SSL/TLS 终止。生产部署需要额外的反向代理配置。

**Status:** 🟡 功能正常但需额外配置

**Workaround:**

参考 [Docker Deployment Guide](docker-deployment-guide.md) 中的反向代理配置:

```nginx
# Nginx 反向代理 + SSL
server {
    listen 443 ssl;
    server_name agenthub.example.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:3000;
        # ...
    }
}
```

推荐使用 [Caddy](https://caddyserver.com/) 获取自动 HTTPS:

```
agenthub.example.com {
    reverse_proxy localhost:3000
}
```

---

## 9. Worker 分布式多节点部署未完善

**Issue:** 虽然 BullMQ 支持多 Worker 实例，但 V3 GA 的分布式部署支持仍有待完善:

| 功能 | 状态 |
|------|------|
| 单节点多 Worker | ✅ 支持 |
| 多节点 Worker | ⚠️ 基础支持 |
| Worker 自动发现 | ❌ 未实现 |
| Worker 健康检查 | ⚠️ 基础支持 |
| Worker Leader 选举 | ❌ 未实现 |
| 任务重新分配 | ❌ 未实现 |

**Status:** 🟡 单节点可用，多节点需手动配置

**Workaround:** 多个应用实例共享同一个 Redis，即可实现多节点 Worker:

```yaml
# docker-compose 多实例
services:
  app-1:
    build: .
    # ...
  app-2:
    build: .
    # ... 共用同一个 Redis
  app-worker:
    build: .
    command: ["node", "worker.js"]  # 只启动 Worker
```

---

## 10. Auth 会话跨容器共享问题

**Issue:** 在多实例部署中，Auth.js 使用 JWT 策略，会话默认不共享。

**Status:** 🟡 需要配置

| 场景 | 状态 |
|------|------|
| 单实例 | ✅ 正常工作 |
| 多实例 (水平扩展) | ⚠️ 需要共享 AUTH_SECRET |
| Session 存储 | ❌ 当前 JWT 模式，无 DB session 共享 |

**Workaround:**

```bash
# 多实例部署时，确保每个实例的 AUTH_SECRET 相同
# 所有实例使用同一个 .env 文件或环境变量配置
export AUTH_SECRET=the-same-secret-for-all-instances
```

---

## 11. Drizzle Kit 双配置管理

**Issue:** V3 维护两套 Drizzle Kit 配置，增加了维护复杂度:

| 配置 | 文件 | 用途 |
|------|------|------|
| SQLite | `drizzle.config.ts` | 本地开发/桌面端 |
| PostgreSQL | `drizzle.pg.config.ts` | 生产部署 |

**Status:** 🟡 正常工作但增加维护成本

```bash
# 生成迁移时需指定配置
pnpm exec drizzle-kit generate --config drizzle.config.ts       # SQLite
pnpm exec drizzle-kit generate --config drizzle.pg.config.ts    # PostgreSQL

# Push 时同理
pnpm exec drizzle-kit push --config drizzle.config.ts
pnpm exec drizzle-kit push --config drizzle.pg.config.ts
```

**Schema 文件:**

| 文件 | 用途 | 行数 (~) |
|------|------|---------|
| `src/db/schema.ts` | SQLite 表定义 | 1300+ |
| `src/db/schema.pg.ts` | PostgreSQL 表定义 | 1300+ |

---

## 12. PostgreSQL Row-Level Security 未完整实现

**Issue:** V3 GA 的代码层 RBAC 已完成，但 PostgreSQL 原生的 Row-Level Security (RLS) 策略尚未实现。

**Status:** 🟡 计划中 (WP-C)

| 安全机制 | 状态 | 说明 |
|----------|------|------|
| 代码层 RBAC (`org-scope.ts`) | ✅ 已实现 | 应用层权限校验 |
| API Middleware | ✅ 已实现 | API 级别的权限拦截 |
| PostgreSQL RLS | ❌ 未实现 | 数据库级别的行级安全策略 |
| 数据加密 | ❌ 未实现 | 列级加密 |

**Workaround:**

当前使用代码层的 `requireOrgAccess` 和 `filterByOrg` 函数实现数据隔离:

```typescript
// 代码层权限校验已足够中小规模部署
const role = await requireOrgAccess(db, userId, orgId)
const filtered = filterByOrg(query, orgId)
```

---

## 附录: 问题优先级

| # | 问题 | 严重程度 | 计划解决 |
|---|------|---------|---------|
| 1 | PostgreSQL 实验性支持 | 中 | v3.1 |
| 2 | OIDC 仅 GitHub | 中 | v3.1 |
| 3 | Redis 依赖 | 低 | 当前设计 |
| 4 | 组织功能 SQLite 不可用 | 低 | 当前设计 |
| 5 | 不支持增量同步 | 中 | v3.2 |
| 6 | 不支持反向同步 | 低 | v3.2 |
| 7 | RBAC UI 不完整 | 中 | v3.1 |
| 8 | Docker SSL 需手动配置 | 低 | 当前设计 |
| 9 | Worker 多节点不完善 | 中 | v3.2 |
| 10 | Auth 跨容器共享 | 低 | v3.1 |
| 11 | Drizzle 双配置 | 低 | 当前设计 |
| 12 | RLS 未实现 | 低 | v3.2 |
