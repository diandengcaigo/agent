# ADR: PostgreSQL 兼容性准备

**状态**: 已采纳 · 2026-07-05  
**关联**: Spec 12 (§5 Data Layer) · `src/db/client.ts` · `drizzle.config.ts`

---

## 背景

AgentHub 开发阶段默认使用 SQLite（通过 `better-sqlite3` + `drizzle-orm/better-sqlite3`），以便零配置本地开发与桌面端分发。生产部署场景可能需要 PostgreSQL 以获得更好的并发控制、连接池、权限体系与托管服务集成。

## 决策

采用 **双数据库策略（Dual-Database Strategy）**：

1. **SQLite** — 默认模式，零配置，适合本地开发、桌面端打包、单用户场景。
2. **PostgreSQL** — 可选模式，通过 `DATABASE_URL` 环境变量启用，适合生产部署、多用户、高并发场景。

### 路由逻辑

`src/db/client.ts` 中的 `createDb()` 函数根据 `DATABASE_URL` 是否存在自动切换：

```typescript
if (process.env.DATABASE_URL) {
  // → PostgreSQL (drizzle-orm/node-postgres + pg.Pool)
} else {
  // → SQLite (better-sqlite3 + drizzle-orm/better-sqlite3)
}
```

### 约束与警告

| 维度 | SQLite | PostgreSQL |
|------|--------|------------|
| 自动 bootstrap | ✅ `bootstrapDatabase(sqlite)` 在模块 init 时同步执行 | ❌ 暂不自动执行，需通过 `drizzle-kit push` / migration 管理 |
| Schema 定义 | `sqliteTable`（drizzle-orm/sqlite-core） | 当前仍复用 `sqliteTable`，列类型（text/integer/real）天然兼容 PG |
| 并发 | 单写者（WAL 模式下可读并发） | 完整 MVCC + 连接池 |
| 数据类型 | TEXT / INTEGER / REAL | text / integer / real — 语义兼容 |
| JSON 处理 | `mode: 'json'` 列自动序列化 | 同上 |

> ⚠️ 注意：当前 schema 文件（`src/db/schema.ts`）使用 `sqliteTable`，但 Drizzle ORM 允许 SQLite schema 在 PostgreSQL 连接上运行，因为列类型（`text()`、`integer()`、`real()`）映射到 PG 的基础类型。完全 PG 原生支持（使用 `pgTable`）可在后续版本中增量迁移。

## 影响

1. **开发体验**：本地开发无需任何变更，仍使用 SQLite；只需设置 `DATABASE_URL` 即可切换。
2. **依赖**：新增 runtime 依赖 `pg` 和 dev 依赖 `@types/pg`。
3. **启动流程**：PG 模式下 `bootstrapDatabase` 不执行，schema 需外部管理。
4. **Electron 打包**：桌面版仍默认使用 SQLite，不受影响。
5. **CI / 测试**：vitest 默认走 SQLite，无需数据库服务；可通过环境变量切换到 PG。

## 后续步骤

- [ ] 将 `schema.ts` 迁移至 Drizzle 的跨方言 schema（`pgTable` / `sqliteTable` 二选一，或使用抽象层）
- [ ] 为 PostgreSQL 编写 `bootstrapDatabase` 的异步等价实现
- [ ] 在 `drizzle.config.ts` 中添加 PostgreSQL 方言配置
- [ ] 编写 PG 模式下的 E2E 测试
