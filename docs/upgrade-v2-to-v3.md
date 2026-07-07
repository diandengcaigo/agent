# V2 → V3 升级指南

> **目标:** 将 AgentHub V2 (SQLite) 升级到 V3 (PostgreSQL)
> **适用版本:** v2.x → v3.0.0
> **升级时间预计:** 15-30 分钟

---

## 目录

1. [升级概览](#1-升级概览)
2. [前置条件](#2-前置条件)
3. [Step 1: 备份当前 SQLite 数据库](#3-step-1-备份当前-sqlite-数据库)
4. [Step 2: 创建 PostgreSQL 数据库](#4-step-2-创建-postgresql-数据库)
5. [Step 3: 运行迁移脚本](#5-step-3-运行迁移脚本)
6. [Step 4: 验证迁移结果](#6-step-4-验证迁移结果)
7. [Step 5: 切换为 PostgreSQL 模式](#7-step-5-切换为-postgresql-模式)
8. [Step 6: 启动应用并验证](#8-step-6-启动应用并验证)
9. [回滚方案](#9-回滚方案)
10. [常见问题](#10-常见问题)

---

## 1. 升级概览

升级流程如下:

```
备份 SQLite DB → 创建 PG DB → dry-run 验证 → apply 迁移 → verify 校验 → 切换 DB_TYPE → 启动应用
```

**升级不会删除您的 SQLite 数据库**，你可以随时切换回 SQLite 模式。

---

## 2. 前置条件

### 2.1 确认当前版本

```bash
# 查看 package.json 版本
grep '"version"' package.json

# 确保当前是 v2.x
```

### 2.2 确认 PostgreSQL 可用

```bash
# 检查 PostgreSQL 客户端
psql --version

# 检查 PostgreSQL 服务器是否运行
pg_isready

# 如果没有 PostgreSQL，可以通过 Docker 启动:
docker run -d \
  --name agenthub-pg \
  -e POSTGRES_USER=agenthub \
  -e POSTGRES_PASSWORD=agenthub \
  -e POSTGRES_DB=agenthub \
  -p 5432:5432 \
  postgres:16-alpine
```

### 2.3 确认 Node.js 和 pnpm

```bash
node --version  # >= 20.x
pnpm --version  # >= 9.x
```

### 2.4 安装迁移依赖

```bash
pnpm install
```

---

## 3. Step 1: 备份当前 SQLite 数据库

### 3.1 找到数据库文件

默认路径: `.agenthub-data/agenthub.db`

```bash
# 确认数据库位置
ls -la .agenthub-data/agenthub.db
```

### 3.2 创建备份

```bash
# 方法 1: 简单复制
cp .agenthub-data/agenthub.db .agenthub-data/agenthub.db.v2-backup

# 方法 2: 使用 SQLite 的备份命令（推荐，确保一致性）
sqlite3 .agenthub-data/agenthub.db ".backup '.agenthub-data/agenthub.db.v2-backup'"

# 方法 3: Windows 命令行
copy ".agenthub-data\\agenthub.db" ".agenthub-data\\agenthub.db.v2-backup"
```

### 3.3 验证备份

```bash
# 确认备份文件存在
ls -la .agenthub-data/agenthub.db*

# 验证备份文件完整性
sqlite3 .agenthub-data/agenthub.db.v2-backup "SELECT count(*) FROM sqlite_master;"
```

---

## 4. Step 2: 创建 PostgreSQL 数据库

### 4.1 创建数据库和用户

```bash
# 通过 psql 创建
psql -h localhost -U postgres -c "CREATE DATABASE agenthub;"
psql -h localhost -U postgres -c "CREATE USER agenthub WITH PASSWORD 'agenthub';"
psql -h localhost -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE agenthub TO agenthub;"
```

### 4.2 验证连接

```bash
# 测试连接
PGPASSWORD=agenthub psql -h localhost -U agenthub -d agenthub -c "SELECT 1;"
```

### 4.3 确认 PostgreSQL schema 已创建

```bash
# 检查 PG schema 表是否已定义
# 在 drizzle-pg 目录中
ls drizzle-pg/
```

如果 `drizzle-pg/` 目录不存在，先生成迁移文件:

```bash
pnpm db:generate --config drizzle.pg.config.ts
```

---

## 5. Step 3: 运行迁移脚本

### 5.1 先执行 Dry-Run（推荐）

在正式迁移前，先执行 dry-run 模式验证兼容性:

```bash
# Windows (PowerShell)
$env:AGENTHUB_DATA_DIR=".agenthub-data"
$env:PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub"
$env:MODE="dry-run"
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts

# Linux / macOS
AGENTHUB_DATA_DIR=".agenthub-data" \
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
MODE=dry-run \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

Dry-run 输出示例:

```
Table agents                         42 read      42 inserted   120ms  a1b2c3d4e5f6
Table projects                       15 read      15 inserted   45ms   b2c3d4e5f6a7
Table tasks                          89 read      89 inserted   203ms  c3d4e5f6a7b8
...
======================================================================
MIGRATION REPORT
 OK agents                           42 read      42 inserted   120ms  a1b2c3d4e5f6
 OK projects                         15 read      15 inserted   45ms   b2c3d4e5f6a7
 OK tasks                            89 read      89 inserted   203ms  c3d4e5f6a7b8
...
----------------------------------------------------------------------
 TOTAL: 1234 rows read, 1234 rows inserted
 Global checksum: f6a7b8c9d0e1...
======================================================================

Migration (dry-run) complete.
```

> **Dry-run 只读不写**: 此模式不会修改 PostgreSQL 数据库。所有操作均为只读。

### 5.2 执行 Apply 迁移

确认 dry-run 无问题后，执行实际迁移:

```bash
# Windows (PowerShell)
$env:AGENTHUB_DATA_DIR=".agenthub-data"
$env:PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub"
$env:MODE="apply"
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts

# Linux / macOS
AGENTHUB_DATA_DIR=".agenthub-data" \
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
MODE=apply \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

---

## 6. Step 4: 验证迁移结果

### 6.1 运行 verify 模式

```bash
# Windows (PowerShell)
$env:PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub"
$env:MODE="verify"
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts

# Linux / macOS
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
MODE=verify \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

### 6.2 手动验证

```bash
# 检查 PostgreSQL 数据
PGPASSWORD=agenthub psql -h localhost -U agenthub -d agenthub -c "\dt"

# 检查行数
PGPASSWORD=agenthub psql -h localhost -U agenthub -d agenthub -c "
  SELECT 'agents' as tbl, count(*) FROM agents
  UNION ALL SELECT 'projects', count(*) FROM projects
  UNION ALL SELECT 'tasks', count(*) FROM tasks
  ORDER BY tbl;
"

# 对比 SQLite 行数
sqlite3 .agenthub-data/agenthub.db "SELECT 'agents', count(*) FROM agents;"
sqlite3 .agenthub-data/agenthub.db "SELECT 'projects', count(*) FROM projects;"
sqlite3 .agenthub-data/agenthub.db "SELECT 'tasks', count(*) FROM tasks;"
```

---

## 7. Step 5: 切换为 PostgreSQL 模式

### 7.1 配置环境变量

编辑 `.env.local` 或 `.env` 文件:

```bash
# .env 或 .env.local
DB_TYPE=postgres
DATABASE_URL=postgresql://agenthub:***@localhost:5432/agenthub

# Redis (用于 BullMQ 队列)
REDIS_URL=redis://localhost:6379

# Auth 密钥
AUTH_SECRET=<openssl rand -base64 32 生成的随机字符串>

# GitHub OAuth (可选)
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
```

### 7.2 运行 PostgreSQL schema 迁移

```bash
# 运行 Drizzle Kit 迁移（创建 PG 表结构）
pnpm exec drizzle-kit migrate --config drizzle.pg.config.ts
```

---

## 8. Step 6: 启动应用并验证

### 8.1 开发模式启动

```bash
# 确保设置了环境变量
export DB_TYPE=postgres
export DATABASE_URL=postgresql://agenthub:***@localhost:5432/agenthub

pnpm dev
```

### 8.2 Docker Compose 启动

```bash
# 使用 V3 专用 Docker Compose 文件
cp .env.example.v3 .env
# 编辑 .env 填入实际值

docker compose -f docker-compose.v3.yml --env-file .env up -d

# 查看日志
docker compose -f docker-compose.v3.yml logs -f app
```

### 8.3 验证应用正常运行

```bash
# 健康检查
curl http://localhost:3000/api/console/health

# 应该返回: {"status":"ok"}
```

### 8.4 验证数据

- 登录应用
- 确认项目、Agent、任务数据都在
- 尝试创建新项目
- 验证审批流程正常

---

## 9. 回滚方案

如需回退到 V2 (SQLite)，执行以下步骤:

### 9.1 快速回滚（切换数据库）

```bash
# 1. 停止应用
docker compose -f docker-compose.v3.yml down

# 2. 切换回 SQLite 模式
export DB_TYPE=sqlite
# 删除或注释 DATABASE_URL

# 3. 恢复备份（如有需要）
cp .agenthub-data/agenthub.db.v2-backup .agenthub-data/agenthub.db

# 4. 启动应用
pnpm dev
```

### 9.2 PostgreSQL 数据回滚

如果需要清空 PostgreSQL 数据（保留表结构）:

```bash
# 使用 migrate 脚本的 rollback 模式
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
MODE=rollback \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

### 9.3 Docker 部署回滚

```bash
# 停止并移除 V3 容器
docker compose -f docker-compose.v3.yml down -v

# 使用原 V2 Docker Compose 启动
docker compose up -d
```

---

## 10. 常见问题

### Q: 迁移脚本报 "SQLite missing tables"

某些表在 SQLite 中不存在，这可能是由于 V2 版本差异。迁移脚本会跳过缺失的表，不影响已存在表的迁移。

### Q: 迁移后数据不一致

1. 检查 dry-run 和 verify 的 checksum 是否一致
2. 检查 SQLite 数据库完整性: `sqlite3 .agenthub-data/agenthub.db "PRAGMA integrity_check;"`
3. 重新运行 apply: 使用 `ON CONFLICT DO NOTHING`，幂等执行

### Q: PostgreSQL 连接失败

```bash
# 检查 PostgreSQL 是否在运行
pg_isready -h localhost

# 检查连接串格式
# 正确格式: postgresql://username:***@hostname:port/database

# 测试连接
PGPASSWORD=your_password psql -h localhost -U agenthub -d agenthub -c "SELECT 1;"
```

### Q: 迁移中途失败

迁移脚本使用批处理插入（每批 100 行），遇到错误会自动降级为逐行插入。如果遇到类型转换错误:

1. 检查 SQLite 中的特殊数据类型
2. 使用 rollback 模式清空 PG 数据
3. 修复数据问题后重新 apply

### Q: 需要保留 SQLite 继续使用

迁移后 SQLite 数据库保持不变。两个数据库可以同时存在:
- SQLite: 用于本地开发/桌面端
- PostgreSQL: 用于生产部署

### Q: 迁移后的校验和不匹配

可能原因:
- PostgreSQL 侧的某些字段进行了自动类型转换
- 时间戳精度差异（SQLite 整数 vs PG timestamp）
- JSON 字段序列化顺序差异

校验和用于参考，行数一致通常可以接受。
