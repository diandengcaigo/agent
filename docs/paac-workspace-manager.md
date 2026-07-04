# PAAC Workspace Manager

更新时间：2026-07-03

## 目标

把项目 workspace 的绑定、查看和恢复边界收束到一个可复核的管理面，至少能把 project、conversation 和 workspace 这条链路串起来。

## 当前覆盖

- workspace manager summary / bind service: `src/server/paac-workspace-manager.ts`
- workspace maintenance service: `src/server/paac-workspace-maintenance.ts`
- worktree lifecycle service: `src/server/paac-worktree-lifecycle.ts`
- API: `src/app/api/paac/workspaces/route.ts`
- workspace maintenance API: `src/app/api/paac/workspace-maintenance/route.ts`
- worktree lifecycle API: `src/app/api/paac/worktrees/route.ts`
- 页面入口: `src/app/paac/workspaces/page.tsx`
- 单测: `src/app/api/paac/workspaces/route.test.ts`
- workspace maintenance 单测: `src/app/api/paac/workspace-maintenance/route.test.ts`
- worktree lifecycle 单测: `src/app/api/paac/worktrees/route.test.ts`

## 输出形状

| 层 | 内容 |
|---|---|
| summary | project、conversation、resolved workspace、binding 状态 |
| bind | 把 `project.workspaceId` 绑定到 primary conversation workspace |
| recovery boundary | backup / restore / validation cleanup 的证据入口 |
| cleanup | validation cleanup dry-run / apply |
| worktree | worktree lifecycle 作为独立 slice，从已绑定 workspace 进入 git branch / worktree |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/workspaces/route.test.ts
pnpm vitest run src/app/api/paac/workspace-maintenance/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这还是最小 workspace manager slice，不是完整的 git worktree orchestrator。
2. 它先把 project 绑定到实际 workspace，并把恢复边界的入口暴露出来。
3. 它现在也能把 validation cleanup 作为可执行 maintenance slice 暴露出来。
4. worktree lifecycle 已经独立成自己的 slice，后续 branch management 可以继续沿这个边界扩展。
