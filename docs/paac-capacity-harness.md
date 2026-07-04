# PAAC Capacity Harness

更新时间：2026-06-28

## 目标

把仓库当前的数据规模、密度和本地承载边界收束成一套可运行、可复核的容量摘要，作为 `PAAC-147 Capacity Harness` 的落地基线。

## 当前覆盖

- 数据规模摘要：`src/server/capacity-harness.ts`
- 容量门禁 API：`src/app/api/paac/capacity-harness/route.ts`
- 重点表统计：`conversations`、`messages`、`agentRuns`、`projects`、`projectTasks`、`projectEvents`、`attachments`

## 容量矩阵

| 检查项 | 预期 |
|---|---|
| Conversation volume | 会话总量保持在软阈值内 |
| Message volume | 消息总量保持在软阈值内 |
| Agent run volume | 运行总量保持在软阈值内 |
| Project density | 最忙项目的任务 / 事件密度不越过硬阈值 |
| Attachment density | 最忙会话的附件数量不越过硬阈值 |

## 运行方式

```bash
pnpm test src/server/capacity-harness.test.ts
pnpm typecheck
pnpm lint
```

## 验收口径

1. 容量摘要使用当前仓库真实数据表，不依赖外部压测系统。
2. 软阈值、硬阈值和当前负载都可在 API 中查看。
3. 后续如果要加真实压测脚本，先挂到这里，再扩展 benchmark。
