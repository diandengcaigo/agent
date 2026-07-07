# PostgreSQL 迁移指南

> **目标:** 将 SQLite 数据库迁移到 PostgreSQL
> **工具:** `scripts/migrate-sqlite-to-postgres.ts`
> **最后更新:** 2026-07-07

---

## 目录

1. [迁移脚本概述](#1-迁移脚本概述)
2. [前置条件](#2-前置条件)
3. [四模式说明](#3-四模式说明)
4. [Dry-Run 模式](#4-dry-run-模式)
5. [Apply 模式](#5-apply-模式)
6. [Verify 模式](#6-verify-模式)
7. [Rollback 模式](#7-rollback-模式)
8. [迁移表清单](#8-迁移表清单)
9. [常见问题](#9-常见问题)

---

## 1. 迁移脚本概述

迁移脚本 `scripts/migrate-sqlite-to-postgres.ts` 支持四种运行模式:

| 模式 | 功能 | 对 SQLite | 对 PostgreSQL |
|------|------|-----------|--------------|
| `dry-run` | 模拟迁移，报告行数和校验和 | 只读 | 只读 |
| `apply` | 实际写入 PostgreSQL | 只读 | 写入 |
| `verify` | 验证数据完整性 | 不需要访问 | 只读 |
| `rollback` | 清空 PostgreSQL 数据 | 不需要访问 | 清空行 |

### 脚本特性

- **幂等执行**: 使用 `ON CONFLICT DO NOTHING`，重复执行不会产生重复数据
- **批量插入**: 每批 100 行，失败自动降级为逐行插入
- **校验和追踪**: 每张表记录 SHA256 checksum，全局校验和确保数据完整性
- **错误恢复**: 单表失败不影响其他表

---

## 2. 前置条件

### 2.1 环境变量

| 变量 | 必填 | 说明 | 示例 |
|------|------|------|------|
| `MODE` | ✓ | 运行模式 | `dry-run` / `apply` / `verify` / `rollback` |
| `PG_CONNECTION_STRING` | ✓ | PostgreSQL 连接串 | `postgresql://agenthub:***@localhost:5432/agenthub` |
| `AGENTHUB_DATA_DIR` | ✗ | SQLite 数据目录 (默认: `.agenthub-data`) | `.agenthub-data` |

### 2.2 依赖

```bash
# 确保已安装 postgres.js 驱动
grep 'postgres' package.json

# 如果没有，安装
pnpm add postgres
```

### 2.3 数据库就绪检查

```bash
# 确认 SQLite 数据库可读
sqlite3 .agenthub-data/agenthub.db ".tables"

# 确认 PostgreSQL 可连接
PGPASSWORD=*** psql -h localhost -U agenthub -d agenthub -c "\dt"
```

### 2.4 PostgreSQL Schema 就绪

确保 PostgreSQL 数据库已有对应表结构。可通过 Drizzle Kit 推送或 SQL 脚本创建:

```bash
# 通过 Drizzle Kit 推送 PG schema
pnpm exec drizzle-kit push --config drizzle.pg.config.ts
```

---

## 3. 四模式说明

### 3.1 模式对比

```
┌────────────────┐
│   SQLite DB    │──── dry-run ──▶ 只读读取，计算校验和
│ (只读)          │──── apply ────▶ 读取并写入 PostgreSQL
└────────────────┘
                    ┌────────────────┐
                    │ PostgreSQL DB  │◀── apply ─── 写入数据
                    │                │◀── verify ── 读取并验证
                    │                │◀── rollback ─ 清空数据
                    └────────────────┘
```

### 3.2 运行方式

```bash
# 标准用法
MODE=<mode> PG_CONNECTION_STRING="postgresql://..." \
  AGENTHUB_DATA_DIR=".agenthub-data" \
  pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts

# Windows PowerShell
$env:MODE="dry-run"
$env:PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub"
$env:AGENTHUB_DATA_DIR=".agenthub-data"
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

---

## 4. Dry-Run 模式

### 4.1 用途

在正式迁移前**模拟迁移过程**，检查:
- PostgreSQL 连接是否正常
- SQLite 数据库是否可读
- 数据类型是否兼容
- 预计迁移的行数和校验和

### 4.2 运行

```bash
MODE=dry-run \
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

### 4.3 输出解读

```
Table agents                         42 read      42 inserted   120ms  a1b2c3d4e5f6
Table projects                       15 read      15 inserted   45ms   b2c3d4e5f6a7
...

======================================================================
MIGRATION REPORT
 OK agents                           42 read      42 inserted   120ms  a1b2c3d4e5f6
 OK projects                         15 read      15 inserted   45ms   b2c3d4e5f6a7
...
----------------------------------------------------------------------
 TOTAL: 1234 rows read, 1234 rows inserted
 Global checksum: f6a7b8c9d0e1...
======================================================================

Migration (dry-run) complete.
```

> **注意:** Dry-run 模式下 `inserted` 列显示的是读取行数（因为未实际写入），用于提供给 apply 模式的参考。

### 4.4 检查点

- ✅ 所有表都成功读取
- ✅ 无 `WARNING: SQLite missing tables` 警告
- ✅ Rows read > 0

---

## 5. Apply 模式

### 5.1 用途

执行实际的数据迁移，将 SQLite 数据写入 PostgreSQL。

### 5.2 运行

```bash
MODE=apply \
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

### 5.3 执行策略

1. 按字母序逐表迁移
2. 每批 100 行插入（批处理模式）
3. 使用 `ON CONFLICT DO NOTHING` 确保幂等性
4. 批插入失败自动降级为逐行插入（记录警告）
5. 每张表计算 checksum
6. 最终输出迁移报告

### 5.4 成功标志

```
MIGRATION REPORT
 OK agents                           ...  read  ...  inserted  ...  checksum
 OK projects                         ...  read  ...  inserted  ...  checksum
 ...
 TOTAL: X rows read, Y rows inserted
 Global checksum: ...
Migration (apply) complete.

Tip: run MODE=verify to validate data integrity.
```

### 5.5 注意事项

- **迁移是幂等的**: 重复运行不会产生重复数据
- **SQLite 只读**: 脚本不会修改 SQLite 数据库
- **大表迁移**: 如有大表，迁移可能需要一些时间，脚本会逐表和分批处理
- **保持 PostgreSSQL 运行**: 迁移过程中不要中断 PostgreSQL 连接

---

## 6. Verify 模式

### 6.1 用途

验证 PostgreSQL 中的数据完整性:
- 行数对比（通过 count(*)）
- 外键约束检查
- SHA256 checksum 校验

### 6.2 运行

```bash
MODE=verify \
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

### 6.3 Verify 检查项

| 检查项 | 方法 | 通过条件 |
|--------|------|---------|
| 行数匹配 | `SELECT count(*)` | 与 dry-run/apply 报告一致 |
| 校验和匹配 | SHA256 | 与 apply 的 checksum 一致 |
| FK 完整性 | 外键检查 | 无孤立引用 |
| 空值处理 | NOT NULL 检查 | 无违反约束的空值 |

### 6.4 失败处理

如果 verify 失败:

1. **行数不匹配**: 检查是否有并发写入，或尝试重新 apply
2. **校验和不匹配**: PostgreSQL 的自动类型转换可能导致差异（如整数与 timestamp）
3. **FK 失败**: 可能是表顺序问题，某些依赖表需要先迁移

---

## 7. Rollback 模式

### 7.1 用途

清空 PostgreSQL 中已迁移的数据，**保留表结构**。

### 7.2 运行

```bash
MODE=rollback \
PG_CONNECTION_STRING="postgresql://agenthub:***@localhost:5432/agenthub" \
pnpm exec tsx scripts/migrate-sqlite-to-postgres.ts
```

### 7.3 Rollback 行为

```
rollback mode:
  1. 连接到 PostgreSQL
  2. 遍历核心表列表
  3. 对每张表执行 DELETE FROM <table>
  4. 不删除表结构
  5. 不删除索引
  6. 输出已清空的行数
```

### 7.4 何时使用 Rollback

- 迁移出现数据问题，需要重新迁移
- 需要切换回 SQLite 模式
- 测试环境的定期清理

---

## 8. 迁移表清单

核心迁移表（`CORE_TABLES`）:

| 表名 | 说明 | 依赖 |
|------|------|------|
| `agents` | Agent 定义 | — |
| `projects` | 项目 | — |
| `conversations` | 对话 | `projects` |
| `tasks` | 任务 | `projects`, `agents` |
| `task_events` | 任务事件 | `tasks` |
| `approvals` | 审批记录 | `tasks` |
| `audit_logs` | 审计日志 | — |
| `artifacts` | 产物 | `projects` |
| `recovery_checkpoints` | 恢复检查点 | `tasks` |
| `scheduled_dispatch_plans` | 调度计划 | `projects` |
| `auth_users` | 用户 | — |
| `auth_accounts` | OAuth 账户 | `auth_users` |
| `auth_sessions` | 会话 | `auth_users` |
| `organizations` | 组织 | — |
| `organization_members` | 组织成员 | `organizations`, `auth_users` |

---

## 9. 常见问题

### 9.1 迁移报 "Connection refused"

```bash
# 检查 PostgreSQL 是否运行
pg_isready -h localhost

# 检查连接字符串格式
# postgresql://user:***@host:port/database
# 注意: 不要使用 postgres:// (已弃用)
```

### 9.2 迁移报 "relation does not exist"

PostgreSQL 中还没有对应的表结构:

```bash
# 先创建表结构
pnpm exec drizzle-kit push --config drizzle.pg.config.ts
# 或手动运行 SQL 创建表
```

### 9.3 某些表显示 "WARNING: SQLite missing tables"

SQLite 数据库中没有这些表（可能是 V2 早期版本）。迁移脚本会跳过这些表，不影响其他表的迁移。

### 9.4 大表迁移超时

PostgreSQL 侧的语句超时设置:

```sql
-- 在 PostgreSQL 中调整超时
SET statement_timeout = '5min';
```

或使用更小的批量大小（需修改脚本中的 `BATCH_SIZE`）。

### 9.5 迁移后数据丢失

迁移不会修改 SQLite 数据库。如果 PostgreSQL 数据有问题:

1. 使用 rollback 清空 PG
2. 检查并修复 SQLite 数据
3. 重新 apply

### 9.6 UUID vs 自增 ID

SQLite 使用整数自增 ID，PostgreSQL 使用 text UUID。迁移脚本会自动处理类型转换。

### 9.7 JSON 字段差异

SQLite 的 JSON 存储为文本，PostgreSQL 使用 JSONB。迁移脚本会正确处理序列化和反序列化。

### 9.8 时间戳精度

SQLite 使用整数（Unix 毫秒时间戳），PostgreSQL 可能使用 `timestamp` 类型。迁移脚本使用 `serializeValue()` 函数自动转换。
