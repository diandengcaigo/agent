# PAAC Runtime Wiring Trial

更新时间：2026-06-30

> 这份文档把 runtime wiring 试点收束成一条可启动的试验线。
>
> 它不是“已经接入外部 runtime”的证明，而是告诉你：现在有哪些 contract 资产已经存在，真正 wiring 什么时候才可以开始。

## 当前状态

- runtime port boundary 已存在。
- 这条试点现在明确选择 `LangGraph` 作为第一条最小 pilot lane。
- OpenAI Agents SDK / A2A 仍然以 contract / gateway / evidence 形态存在，先不进入 pilot gate。
- trial gate 现在会输出 runnable checklist、pilot gate 和 evidence output。

## 试点边界

1. 一次只试一条 runtime wiring 线。
2. 先保留 built-in orchestrator 作为默认路径。
3. 试点必须留下 runnable checklist、trial gate 和 evidence output。

## 试点入口

- [`/api/paac/runtime-wiring-trial`](/api/paac/runtime-wiring-trial)
- [`/management/paac`](/management/paac)
- [`/projects/[id]/qualification-service`](/projects/[id]/qualification-service)
- [`docs/paac-follow-up-program.md`](./paac-follow-up-program.md)
- [`docs/paac-follow-up-watchlist.md`](./paac-follow-up-watchlist.md)

## 结束条件

- 至少一条 runtime pilot 的真实 wiring 证据可复核。
- 能清楚写出 adapter 行为、路由行为和迁移成本。
- 不再把 contract boundary 误写成 wiring complete。
