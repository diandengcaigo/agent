# PAAC Worktree Lifecycle

更新时间：2026-07-03

## 目标

把项目的 git worktree 创建、查看和删除收束到一个单独的执行切片里，确保 worktree 只从已绑定的 project workspace 根创建，并且路径固定落在 `.agenthub-data/worktrees/...` 下。

## 当前覆盖

- worktree lifecycle service: `src/server/paac-worktree-lifecycle.ts`
- worktree lifecycle API: `src/app/api/paac/worktrees/route.ts`
- worktree lifecycle 单测: `src/app/api/paac/worktrees/route.test.ts`

## 输出形状

| 层 | 内容 |
|---|---|
| summary | project、bound workspace、git repo、worktree 列表、当前分支 |
| create | 用 `git worktree add` 在 dataDir 下创建 worktree |
| delete | 用 `git worktree remove` 清理 worktree，并 prune 残留元数据 |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/worktrees/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这不是完整的 GitOps 层，只是 PAAC 工作区执行面的 worktree slice。
2. 它要求 project 先绑定 workspace，再从绑定后的 repo root 生成 worktree。
3. 它把 worktree 路径约束在 `AGENTHUB_DATA_DIR/worktrees` 下，避免写到任意目录。
