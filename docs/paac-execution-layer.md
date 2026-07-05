# PAAC Execution Layer

更新时间：2026-07-03

## 目标

把 PR-016 的底层执行层拆成可复核的三条线:

1. Worker router: task claim + shared-resource arbitration
2. Worker registry: worker registration + heartbeat + capability tags
3. Workspace manager: workspace binding + workspace utils + restore / backup / recovery boundary
4. Worktree lifecycle: git worktree create / delete on bound workspace
5. Review console: review cycle summary + create/review entrypoint
6. Run review: run evidence, diff summary, and takeover / release control
7. Recovery path: durable workflow service + backup restore runbook

## 当前覆盖

- execution layer summary: `src/server/paac-execution-layer.ts`
- summary API: `src/app/api/paac/execution-layer/route.ts`
- 单测: `src/app/api/paac/execution-layer/route.test.ts`
- 页面入口: `src/app/paac/page.tsx`、`src/app/paac/workers/page.tsx`、`src/app/paac/workspaces/page.tsx`、`src/app/paac/runs/latest/review/page.tsx`、`src/app/paac/runs/[runId]/review/page.tsx`

## 输出形状

| 层 | 内容 |
|---|---|
| worker router | task claim route、shared-resource arbitration route、worker registry route |
| worker registry | worker registry service、heartbeat route |
| workspace manager | workspace manager service、workspace route、workspace utils、restore routes、backup route |
| worktree lifecycle | git worktree service、worktree route |
| review console | review console service、PAAC review route |
| run review | run review service、run review route |
| latest run review | latest run review route |
| recovery path | durable workflow service 与 backup restore runbook |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/execution-layer/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这是 PR-016 的底层证据切片，不是最终 Worker 平台。
2. 它把 worker routing 和 workspace boundary 拉成一条可验证路径。
3. 后续如果补 worker daemon、lease/heartbeat 或 branch management，这里可以继续扩展。
