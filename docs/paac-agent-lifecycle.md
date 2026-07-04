# PAAC Agent / Team Lifecycle Registry

更新时间：2026-06-29

## 目的

把 Agent / Team 的 definition、version、instance、team 统一收进一个可记录状态转移的生命周期层。

## 当前范围

- `definition`、`version`、`instance`、`team` 四类 subject 已可创建。
- subject 状态支持 `draft`、`active`、`draining`、`terminated`、`retired`。
- 每次创建和状态迁移都会写入 lifecycle event，保留回溯证据。
- `/management/paac` 的 Agent Studio 已提供发布、canary、rollback 和 deprecate 的快捷操作入口。

## 入口

- [`src/server/agent-lifecycle-service.ts`](../src/server/agent-lifecycle-service.ts)
- [`src/app/api/paac/agent-lifecycle/route.ts`](../src/app/api/paac/agent-lifecycle/route.ts)
- [`src/app/api/paac/agent-lifecycle/replace/route.ts`](../src/app/api/paac/agent-lifecycle/replace/route.ts)
- [`/management/paac`](/management/paac) 的 Agent Studio 面板

## 当前约束

- 这是 V1.7 Agent / Team 生命周期的最小落点，还不是完整的编排器。
- 当前先保证 subject、状态和事件都能落库和回放。
