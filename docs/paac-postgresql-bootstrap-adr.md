# ADR-120: PostgreSQL Bootstrap Final Record

更新时间：2026-06-28

## Context

AgentHub 当前以 SQLite / `better-sqlite3` 作为默认运行时，且本地 bootstrap、构建和门禁链路都已经稳定。现阶段切换 PostgreSQL 不会提升当前交付目标，反而会引入额外的迁移、验证和回滚成本。

## Decision

- SQLite 继续作为默认运行时。
- PostgreSQL 仅保留为未来可选后端。
- 当前仓库不承诺双栈同时可写、可测、可发布。

## Consequences

- 现有本地交付链路保持稳定。
- PAAC 控制面不被数据库迁移打断。
- PostgreSQL 相关工作可以延后到真正需要时再做。
- 当前仓库不会出现 PostgreSQL 生产化实现。

## Alternatives

- SQLite 主线 + 未来兼容层。
- PostgreSQL 专用 bootstrap 路径。

## Rollout

1. 保持 SQLite 为唯一默认运行时。
2. 若未来要迁移，先明确 PostgreSQL 是可选后端还是只读兼容层。
3. 再补 driver、schema bootstrap、smoke test 和回滚路径。

## Exit Criteria

- `src/db/client.ts` 仍然是 SQLite first。
- `docs/paac-postgresql-bootstrap-gate.md` 仍然只把 PostgreSQL 视为 `warn`。
- `/api/paac/postgresql-bootstrap-gate` 和 `/management/paac` 都不会把迁移写成已完成。

## Related

- [`docs/paac-postgresql-bootstrap.md`](./paac-postgresql-bootstrap.md)
- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)
- [`docs/paac-postgresql-bootstrap-operator.md`](./paac-postgresql-bootstrap-operator.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
