# ADR-120: PostgreSQL Bootstrap Boundary

更新时间：2026-06-28

## Status

Accepted

## Context

当前仓库以 SQLite / `better-sqlite3` 为默认运行时，并且已经有稳定的本地 bootstrap、构建和门禁链路。此时切到 PostgreSQL 不会改善当前交付目标，只会增加不必要的迁移风险。

## Decision

- SQLite 继续作为默认运行时。
- PostgreSQL 只保留为未来可选后端。
- 当前仓库不承诺双栈同时可写、可测、可发布。

## Consequences

### Positive

- 现有本地交付链路保持稳定。
- PAAC 控制面不被数据库迁移打断。
- PostgreSQL 工作可以延后到真正需要时再做。

### Negative

- 当前仓库不会出现 PostgreSQL 生产化实现。
- 需要 PostgreSQL 的场景要等后续里程碑。

## Alternatives

- 方案 A: SQLite 主线 + 未来兼容层。
- 方案 B: PostgreSQL 专用 bootstrap 路径。

## Rollout

1. 保持 SQLite 为唯一默认运行时。
2. 先定义 PostgreSQL 是可选后端还是只读兼容层。
3. 再补 driver、schema bootstrap、smoke test 和回滚路径。

## Related Gates

- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)
- [`docs/paac-postgresql-bootstrap-adr.md`](./paac-postgresql-bootstrap-adr.md)
- [`docs/paac-postgresql-bootstrap-operator.md`](./paac-postgresql-bootstrap-operator.md)
- [`/api/paac/postgresql-bootstrap-gate`](../src/app/api/paac/postgresql-bootstrap-gate/route.ts)
- [`/management/paac`](/management/paac)

## Related

- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
