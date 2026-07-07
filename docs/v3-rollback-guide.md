# V3 回滚指南

> **目标:** 从 V3 (PostgreSQL) 回滚到 V2 (SQLite)
> **适用场景:** 迁移后发现问题、需要紧急回退
> **最后更新:** 2026-07-07

---

## 目录

1. [回滚概览](#1-回滚概览)
2. [切换回 SQLite 模式](#2-切换回-sqlite-模式)
3. [PostgreSQL 数据回滚](#3-postgresql-数据回滚)
4. [数据恢复](#4-数据恢复)
5. [Docker 回滚](#5-docker-回滚)
6. [完全卸载 V3 组件](#6-完全卸载-v3-组件)

---

## 1. 回滚概览

### 1.1 回滚决策树

```
是否需要回滚？
│
├── 仅切换数据库: PostgreSQL → SQLite
│   └── ⏱ 2 分钟
│   └── 保留 PostgreSQL 数据（可后续恢复）
│
├── 需要清理 PostgreSQL 数据
│   ├── ⏱ 5 分钟
│   └── Mode: rollback (清空表数据，保留表结构)
│
├── 需要完整删除 PostgreSQL 数据库
│   ├── ⏱ 10 分钟
│   └── DROP DATABASE + 删除 Docker volumes
│
└── 需要恢复备份数据
    └── ⏱ 5-15 分钟
    └── 从备份文件恢复 SQLite 数据
```

### 1.2 回滚前提

- ✅ 确保 SQLite 备份存在: `.agenthub-data/agenthub.db.v2-backup`
- ✅ 确保应用可访问 SQLite 数据库文件
- ✅ 确保环境变量已正确配置为 SQLite 模式

---

## 2. 切换回 SQLite 模式

### 2.1 本地开发环境

**方式 A: 环境变量切换**

```bash
# 1. 编辑 .env 或 .env.local，注释或删除 PostgreSQL 配置
# DB_TYPE=postgres
# DATABASE_URL=postgresql://...

# 2. 或者显式设置 SQLite
export DB_TYPE=sqlite
unset DATABASE_URL

# 3. 确保 SQLite 数据库存在
ls -la .agenthub-data/agenthub.db

# 4. 启动应用
pnpm dev
```

**方式 B: 恢复备份**

```bash
# 1. 停止应用 (Ctrl+C)

# 2. 备份当前 PostgreSQL 数据（可选）
cp .agenthub-data/agenthub.db .agenthub-data/agenthub.db.v3-attempt

# 3. 恢复 v2 备份
cp .agenthub-data/agenthub.db.v2-backup .agenthub-data/agenthub.db

# 4. 清理环境变量
unset DATABASE_URL
export DB_TYPE=sqlite

# 5. 重启应用
pnpm dev
```

### 2.2 验证 SQLite 模式

```bash
# 1. 访问健康检查端点
curl http://localhost:3000/api/console/health

# 2. 确认数据库为 SQLite
# 日志中应显示 "SqliteDbAdapter initialized"

# 3. 确认数据正常
# - 项目列表可见
# - Agent 列表可见
# - 历史对话可查看
```

---

## 3. PostgreSQL 数据回滚

### 3.1 使用迁移脚本 Rollback 模式

```bash
# Rollback 模式会清空 PostgreSQL 中所有已迁移表的数据
# 保留表结构、索引和约束

PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
MODE=rollback \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

**Rollback 行为**:

```
1. 连接 PostgreSQL
2. 遍历所有核心表
3. 每张表执行: DELETE FROM <table>
4. 不执行: DROP TABLE / DROP INDEX
5. 输出每张表清空的行数
```

### 3.2 手动 PostgreSQL 回滚

如果您需要更彻底的回滚:

```bash
# 方式 A: 清空特定表
psql -h localhost -U agenthub -d agenthub -c "
TRUNCATE TABLE agents, projects, conversations, tasks,
  task_events, approvals, audit_logs, artifacts,
  recovery_checkpoints, scheduled_dispatch_plans CASCADE;
"

# 方式 B: 清空所有业务表（保留 auth 表）
psql -h localhost -U agenthub -d agenthub -c "
TRUNCATE TABLE agents, projects, conversations, tasks,
  task_events, approvals, audit_logs, artifacts,
  recovery_checkpoints, scheduled_dispatch_plans,
  organizations, organization_members CASCADE;
"
```

### 3.3 删除 PostgreSQL 数据库

```bash
# 方式 A: 删除数据库并重建
psql -h localhost -U postgres -c "DROP DATABASE agenthub;"
psql -h localhost -U postgres -c "CREATE DATABASE agenthub;"
psql -h localhost -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE agenthub TO agenthub;"

# 方式 B: 删除 schema 并重建
psql -h localhost -U agenthub -d agenthub -c "
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO agenthub;
"
```

---

## 4. 数据恢复

### 4.1 从 SQLite 备份恢复

```bash
# 场景: PostgreSQL 数据损坏，需要从 SQLite 备份重新迁移

# 1. 回滚 PostgreSQL
PG_CONNECTION_STRING="postgresql://..." MODE=rollback pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts

# 2. 确保 SQLite 数据正确
# 如果需要使用备份:
cp .agenthub-data/agenthub.db.v2-backup .agenthub-data/agenthub.db

# 3. 重新迁移
PG_CONNECTION_STRING="postgresql://..." MODE=apply pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts

# 4. 验证
PG_CONNECTION_STRING="postgresql://..." MODE=verify pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

### 4.2 从 PostgreSQL Dump 恢复

```bash
# 场景: 有 PostgreSQL 的 pg_dump 备份

# 1. 删除并重建数据库
psql -h localhost -U postgres -c "DROP DATABASE agenthub;"
psql -h localhost -U postgres -c "CREATE DATABASE agenthub;"

# 2. 恢复
psql -h localhost -U agenthub -d agenthub < backups/agenthub-20260707.sql

# 或从压缩文件
gunzip -c backups/agenthub-20260707.sql.gz | psql -h localhost -U agenthub -d agenthub
```

### 4.3 跨模式数据同步（如果支持）

```bash
# 如果未来支持双向同步:
# SQLite → PostgreSQL: MODE=apply
# PostgreSQL → SQLite: （需额外工具，当前不支持）
```

> **注意:** 当前版本**不支持**从 PostgreSQL 自动同步回 SQLite。

---

## 5. Docker 回滚

### 5.1 从 V3 Docker Compose 回退

```bash
# 1. 停止并移除 V3 容器
docker compose -f docker-compose.v3.yml down

# 2. （可选）删除 V3 数据卷（⚠️ 不可逆！）
docker compose -f docker-compose.v3.yml down -v

# 3. 使用 V2 Docker Compose 启动
docker compose up -d

# 4. 确认 V2 应用正常运行
curl http://localhost:3000/api/console/health
```

### 5.2 保留 PostgreSQL 数据

如果只想切换回 SQLite 但保留 PostgreSQL 数据:

```bash
# 1. 停止 V3 app 服务（保留 postgres 和 redis）
docker compose -f docker-compose.v3.yml stop app

# 2. 使用原始 docker-compose.yml 启动 V2
docker compose up -d

# 3. V3 的 PostgreSQL 数据保留在卷中
# 可通过以下命令连接:
docker compose -f docker-compose.v3.yml exec postgres psql -U agenthub -d agenthub
```

### 5.3 Docker 数据卷管理

```bash
# 列出所有卷
docker volume ls | grep agenthub

# 查看卷详情
docker volume inspect agenthub_pgdata

# 备份卷数据
docker run --rm \
  -v agenthub_pgdata:/source \
  -v $(pwd)/backups:/backup \
  alpine tar czf /backup/pgdata-$(date +%Y%m%d).tar.gz -C /source .

# 恢复卷数据
docker run --rm \
  -v agenthub_pgdata:/target \
  -v $(pwd)/backups:/backup \
  alpine tar xzf /backup/pgdata-20260707.tar.gz -C /target
```

---

## 6. 完全卸载 V3 组件

### 6.1 清理清单

| 组件 | 清理方法 | 风险 |
|------|---------|------|
| PostgreSQL 数据库 | DROP DATABASE | 高 — 数据丢失 |
| PostgreSQL Docker 容器 | `docker compose down` | 低 |
| PG 数据卷 | `docker volume rm` | 高 — 数据丢失 |
| Redis 数据 | `docker compose down` | 中 — 队列数据丢失 |
| Docker 镜像 | `docker rmi` | 低 |
| 环境变量 | 编辑 `.env` / `.env.local` | 低 |
| V3 迁移记录 | drizzle-pg 目录 | 低 |

### 6.2 完整卸载步骤

```bash
# 1. 停止应用
docker compose -f docker-compose.v3.yml down

# 2. 删除 V3 数据卷
docker volume rm agenthub_pgdata agenthub_redisdata

# 3. 删除 V3 Docker 镜像
docker rmi agenthub-app

# 4. 清理环境变量
# 编辑 .env，删除或注释以下行:
# DB_TYPE=postgres
# DATABASE_URL=...
# REDIS_URL=...
# AUTH_SECRET=...
# GITHUB_CLIENT_ID=...
# GITHUB_CLIENT_SECRET=...

# 5. 删除 migration 缓存
rm -rf drizzle-pg/

# 6. 确认 SQLite 数据库存在
ls -la .agenthub-data/agenthub.db

# 7. 以 SQLite 模式启动
pnpm dev
```

### 6.3 回滚后验证清单

- [ ] 应用正常启动，无数据库连接错误
- [ ] 健康检查返回 `{"status":"ok"}`
- [ ] 项目列表和历史数据可见
- [ ] Agent 列表和配置正常
- [ ] 可创建新对话
- [ ] 可执行工具调用
- [ ] 审批流程正常
- [ ] 日志中显示 SQLite adapter 启动
