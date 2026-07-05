# PAAC Standard Acceptance Suite

更新时间：2026-06-29

## 目标

把 V1.7 需要的固定多 Agent 验收场景收束成一套可复核的标准场景集，作为 `PAAC-149 Standard Acceptance Suite` 的落地基线。

## 当前覆盖

- 固定多 Agent 场景定义：`src/server/paac-standard-acceptance-suite.ts`
- 标准场景集 API：`src/app/api/paac/standard-acceptance-suite/route.ts`
- 管理页入口：`src/app/management/paac/page.tsx`
- 证据入口：`src/app/management/paac/page.tsx`、`docs/paac-control-evidence.md`

## 场景矩阵

| 场景 | 预期 |
|---|---|
| Parallel implementation | 多个实现 Agent 并行推进，仍保持证据隔离和结果完整 |
| Handoff drain replace | draining 和 replacement 之间能通过 state transfer bundle 接续 |
| Abort and recover | abort 后能清理 pending work，并给出可复跑的恢复证据 |
| Resource rationing | worktree / browser / migration / quota 资源能在预算下公平分配 |

## 核心门禁

| 检查项 | 预期 |
|---|---|
| Fixed scenario set | 场景集固定、可复跑、面向多 Agent 协作 |
| Cost budget | 每个场景都有显式 cost ceiling，且总预算有硬上限 |
| Recovery requirements | 每个场景都定义恢复要求 |
| Hard gates | 每个场景都定义硬门禁 |
| Surface coverage | 企业验收、chaos、capacity、管理页和证据页都能找到它 |

## 运行方式

```bash
pnpm test src/server/paac-standard-acceptance-suite.test.ts
pnpm typecheck
pnpm lint
```

## 验收口径

1. 场景必须是固定枚举，不依赖临时拼装。
2. 每个场景必须同时带有成本上限、恢复要求和硬门禁。
3. 管理页和证据页都能直接跳转到这个场景集。
