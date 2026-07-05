# PAAC Worker Registry

更新时间：2026-07-03

## 目标

把本地 Worker 节点的注册、心跳和状态可视化收束到一个可复核的管理面，至少能看到 online / busy / standby / offline 状态。

## 当前覆盖

- worker registry service: `src/server/paac-worker-registry.ts`
- API: `src/app/api/paac/workers/route.ts`
- heartbeat API: `src/app/api/paac/workers/[id]/heartbeat/route.ts`
- 单测: `src/app/api/paac/workers/route.test.ts`
- heartbeat 单测: `src/app/api/paac/workers/[id]/heartbeat/route.test.ts`

## 输出形状

| 层 | 内容 |
|---|---|
| summary | worker 总数、status 分布、stale worker 列表 |
| register | 注册 / 更新 worker 节点，写入 capability tags |
| heartbeat | 刷新 heartbeatAt 并更新状态 / lease owner |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/workers/route.test.ts src/app/api/paac/workers/[id]/heartbeat/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这还不是分布式调度器。
2. 但它已经把 worker 节点状态和心跳放进了正式的持久化面。
3. 后续 worker router 可以直接挂到这层来做 capability matching 和 busy/standby 切换。
