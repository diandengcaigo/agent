# PAAC Worker Router

更新时间：2026-07-03

## 目标

把 task claim、worker registry、workspace 绑定和 worktree 租约串成一个可见的 worker routing 路径。

## 当前覆盖

- worker router summary / route: `src/server/paac-worker-router.ts`
- worker registry service: `src/server/paac-worker-registry.ts`
- worker registry API: `src/app/api/paac/workers/route.ts`
- worker heartbeat API: `src/app/api/paac/workers/[id]/heartbeat/route.ts`
- API: `src/app/api/paac/worker-router/route.ts`
- 单测: `src/app/api/paac/worker-router/route.test.ts`
- worktree lifecycle API: `src/app/api/paac/worktrees/route.ts`

## 输出形状

| 层 | 内容 |
|---|---|
| summary | project、workspace、ready task、worker registry、worktree reservation |
| route | 先校验 worker registry，再 claim 兼容的 ready task，并在 workspace 存在时申请 worktree reservation |
| worktree | worktree lifecycle 现在独立成 route，负责 git worktree create / delete |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/worker-router/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这还是最小 worker routing slice，不是完整 WorkerDaemon。
2. 它已经能把 project task claim、worker registry 和 worktree lease 串起来。
3. 后续 worker busy/standby 切换可以继续挂在这里，worktree cleanup 已经单独收束到 worktree lifecycle slice。
