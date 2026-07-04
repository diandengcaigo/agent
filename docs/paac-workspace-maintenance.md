# PAAC Workspace Maintenance

更新时间：2026-07-03

## 目标

把 workspace 恢复边界里的维护动作收束成一个独立切片，当前先暴露 validation cleanup 的 dry-run / apply。

## 当前覆盖

- workspace maintenance service: `src/server/paac-workspace-maintenance.ts`
- workspace maintenance API: `src/app/api/paac/workspace-maintenance/route.ts`
- workspace maintenance 单测: `src/app/api/paac/workspace-maintenance/route.test.ts`

## 输出形状

| 层 | 内容 |
|---|---|
| summary | cleanup 计划、候选目录、删除计数、恢复入口证据 |
| apply | 在 `apply=true` 时执行 validation cleanup |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/workspace-maintenance/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这是恢复边界的 maintenance slice，不是完整 workspace repair 平台。
2. 它只清理 validation smoke 相关的临时数据，保持危险动作显式可审计。
