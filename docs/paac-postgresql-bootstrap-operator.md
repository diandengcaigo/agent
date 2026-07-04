# PAAC-120 PostgreSQL Bootstrap Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-120` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库为什么仍然是 SQLite first。
2. PostgreSQL 什么时候只算未来可选后端，什么时候才算真的开始迁移。
3. 现场复核时应该先看哪些边界和证据。
4. 未来要切 PostgreSQL 时，最少要补哪些步骤。

## 当前实现

- [`docs/paac-postgresql-bootstrap.md`](./paac-postgresql-bootstrap.md)
- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)
- [`docs/paac-postgresql-bootstrap-adr.md`](./paac-postgresql-bootstrap-adr.md)
- [`src/db/client.ts`](../src/db/client.ts)
- [`src/db/bootstrap.ts`](../src/db/bootstrap.ts)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `PostgreSQL bootstrap` 和 `PostgreSQL bootstrap ADR`。
3. 打开 [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md) 复核 SQLite-first 边界。
4. 打开 [`docs/paac-postgresql-bootstrap-adr.md`](./paac-postgresql-bootstrap-adr.md) 复核最终决策。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| SQLite-first runtime | `________` | `src/db/client.ts` | 仍以 SQLite first 才算 `pass` |
| PostgreSQL driver | `________` | `docs/paac-postgresql-bootstrap-gate.md` | 没有 driver 只能算 `warn` |
| Postgres dialect wiring | `________` | `docs/paac-postgresql-bootstrap-gate.md` | 没有 wiring 只能算 `warn` |
| ADR status | `________` | `docs/paac-postgresql-bootstrap-adr.md` | 决策已记录才算 `pass` |
| Bootstrap rollout | `________` | `docs/paac-postgresql-bootstrap-gate.md` | rollout 步骤已列出才算 `pass` |

## 判定口径

- `pass` 只表示 PostgreSQL bootstrap 边界已经明确。
- `warn` 只表示 PostgreSQL 还没有进入默认执行路径。
- `fail` 表示 SQLite first 边界或决策记录不可复核。

## 不做的事

- 不把 PostgreSQL 误写成已经是默认运行时。
- 不把文档完成误写成迁移完成。
- 不承诺双栈同时可写、可测、可发布。

## 什么时候继续推进

- 当前仓库仍以 SQLite / `better-sqlite3` 为主时。
- 未来真的需要 PostgreSQL 时，先补 driver、dialect、bootstrap、smoke、rollback。
- 需要把 PostgreSQL 从 ADR 走向可执行迁移计划时。

## 验收模板

- [x] `docs/paac-postgresql-bootstrap.md` 已写清决策和后果。
- [x] `docs/paac-postgresql-bootstrap-gate.md` 已写清门禁和执行顺序。
- [x] `docs/paac-postgresql-bootstrap-adr.md` 已压缩成终版 ADR。
- [x] `docs/paac-postgresql-bootstrap-operator.md` 已把现场执行表补齐。
- [x] `/management/paac` 可直接看到 PostgreSQL bootstrap 入口。

## 关联

- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)
- [`docs/paac-postgresql-bootstrap-adr.md`](./paac-postgresql-bootstrap-adr.md)
- [`src/db/client.ts`](../src/db/client.ts)
- [`src/db/bootstrap.ts`](../src/db/bootstrap.ts)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
