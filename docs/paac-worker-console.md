# PAAC Worker Console

更新时间：2026-07-03

## 目标

把 Vibemux-style 的执行控制层收束到一个统一控制面，至少能在同一页看到 review、workspace、audit 和 recovery 的入口与证据。

## 当前覆盖

- worker console summary：`src/server/paac-worker-console.ts`
- execution layer summary：`src/server/paac-execution-layer.ts`
- worker router summary：`src/server/paac-worker-router.ts`
- summary API：`src/app/api/paac/worker-console/route.ts`
- execution layer API：`src/app/api/paac/execution-layer/route.ts`
- worker router API：`src/app/api/paac/worker-router/route.ts`
- 页面入口：`src/app/paac/page.tsx`、`src/app/paac/workers/page.tsx`
- 单测：`src/app/api/paac/worker-console/route.test.ts`
- execution layer 单测：`src/app/api/paac/execution-layer/route.test.ts`
- worker router 单测：`src/app/api/paac/worker-router/route.test.ts`
- 管理页入口：`src/app/management/paac/page.tsx`

## 输出形状

| 层 | 内容 |
|---|---|
| review | review cycle 总数、open review 总数、review cycle id 片段 |
| workspace | tenant isolation 的 workspace guard 信号 |
| recovery | restore / backup 路由和恢复手册是否存在 |
| control surface | 管理页和进度首页上的统一入口 |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/worker-console/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这不是 WorkerRouter 或 WorkspaceManager 的最终实现。
2. 它先把 review / workspace / recovery 的控制面信息合并成一个 JSON 和一个可见面板。
3. 后续如果开始补 PR-016 底层能力，这里可以继续作为上层控制台入口。
