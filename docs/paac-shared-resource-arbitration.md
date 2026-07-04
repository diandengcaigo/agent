# PAAC Shared Resource Arbitration

更新时间：2026-06-29

## 目的

把 PAAC 中会互相抢占的共享资源统一收口到一个可审计的租约层，覆盖 `worktree`、`db_migration`、`browser_session`、`cloud_resource` 和 `api_quota` 五类资源。

## 作用

- 同一 `project + scopeType + scopeKey` 只能保留一条有效预约。
- 同一 `resourceType + resourceKey` 的活跃预约按先到先排队，避免并发冲突。
- 租约到期后可续租，主动释放后自动提升下一条排队预约。
- 所有变更同时落 `shared_resource_reservations` 与 `shared_resource_arbitration_events`，方便回放和审计。

## 核心模型

| 字段 | 含义 |
|---|---|
| `projectId` | 归属项目 |
| `scopeType` / `scopeKey` | 预约归属的工作域 |
| `resourceType` | 资源类型 |
| `resourceKey` | 资源实例键 |
| `ownerId` | 实际持有者 |
| `budgetUnits` | 预算单位 |
| `status` | `queued` / `admitted` / `released` / `denied` |
| `leaseExpiresAt` | 租约到期时间 |
| `decisionReason` | 决策说明 |

## API

- `GET /api/paac/shared-resource-arbitration`
- `GET /api/paac/shared-resource-arbitration?resourceType=worktree`
- `POST /api/paac/shared-resource-arbitration`
- `PATCH /api/paac/shared-resource-arbitration`
- `DELETE /api/paac/shared-resource-arbitration`

## 证据

- [`src/server/shared-resource-arbitration-service.ts`](../src/server/shared-resource-arbitration-service.ts)
- [`src/server/shared-resource-arbitration-service.test.ts`](../src/server/shared-resource-arbitration-service.test.ts)
- [`src/app/api/paac/shared-resource-arbitration/route.ts`](../src/app/api/paac/shared-resource-arbitration/route.ts)
- [`src/app/api/paac/shared-resource-arbitration/route.test.ts`](../src/app/api/paac/shared-resource-arbitration/route.test.ts)
- [`src/db/schema.ts`](../src/db/schema.ts)
- [`src/db/bootstrap.ts`](../src/db/bootstrap.ts)
