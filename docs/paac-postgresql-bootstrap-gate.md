# PAAC PostgreSQL Bootstrap Gate

更新时间：2026-06-28

## 目的

把 `PAAC-120` 的 PostgreSQL bootstrap 诉求收束成一张门禁页，明确当前仓库为什么仍以 SQLite 为主，以及未来切换 PostgreSQL 需要先补哪些边界。

## 当前结论

- 当前仓库仍然是 SQLite / `better-sqlite3` first。
- 目前没有 `pg` 驱动，也没有 PostgreSQL dialect wiring。
- `docs/paac-postgresql-bootstrap.md` 是短 ADR，只记录边界、决策和后续推进顺序。

## 边界说明

这张门禁只证明三件事：

1. 默认运行时仍然是 SQLite。
2. PostgreSQL 还没有进入默认执行路径。
3. `PAAC-120` 的边界和决策已经写成短 ADR。

它不证明：

- PostgreSQL 已经可连接。
- 双栈运行时已经切换完成。
- 未来迁移可以跳过 driver、dialect 或 smoke 步骤。

## 当前实现

- [`src/db/client.ts`](../src/db/client.ts)
- [`src/db/bootstrap.ts`](../src/db/bootstrap.ts)
- [`docs/paac-postgresql-bootstrap.md`](./paac-postgresql-bootstrap.md)
- [`docs/paac-postgresql-bootstrap-operator.md`](./paac-postgresql-bootstrap-operator.md)
- [`/management/paac`](/management/paac)
- [`/api/paac/postgresql-bootstrap-gate`](/api/paac/postgresql-bootstrap-gate)

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| SQLite-first runtime | 仍然以 `better-sqlite3` 为默认运行时 | 当前保持 `pass` |
| PostgreSQL driver | `pg` 驱动存在 | 当前为 `warn` |
| Postgres dialect wiring | `drizzle-orm/postgres-js` 或等价 wiring 存在 | 当前为 `warn` |
| Bootstrap plan | bootstrap 方案已文档化 | 当前为 `pass` |

## 操作步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 PostgreSQL bootstrap gate 的检查项。
3. 打开 [`docs/paac-postgresql-bootstrap.md`](./paac-postgresql-bootstrap.md) 和 [`docs/paac-postgresql-bootstrap-adr.md`](./paac-postgresql-bootstrap-adr.md) 阅读完整方案。
4. 如果未来真的要迁移，先补 driver / dialect / bootstrap / smoke，再考虑改默认运行时。

## 验收模板

- [x] `src/db/client.ts` 仍然明确是 SQLite first。
- [x] `docs/paac-postgresql-bootstrap.md` 已写清楚决策和后果。
- [x] `docs/paac-postgresql-bootstrap-adr.md` 已压缩成更正式的终版 ADR。
- [x] `docs/paac-postgresql-bootstrap-gate.md` 可以作为操作手册。
- [x] `docs/paac-postgresql-bootstrap-operator.md` 已形成现场执行表。
- [x] `/api/paac/postgresql-bootstrap-gate` 可返回 gate JSON。
- [x] `/management/paac` 能直接看到该门禁入口。
- [x] 边界说明已明确不把文档完成误写成运行时切换完成。

## 结论

`PAAC-120` 在当前仓库里的合理推进方式，是先把 bootstrap 边界和切换顺序固定住，而不是贸然把 SQLite 主线改成 PostgreSQL。
