# PAAC Run Review

更新时间：2026-07-03

## 目标

把单个 agent run 的证据面收束到一个可复核接口，暴露 task result、changed files、command evidence、side effects 和 workflow takeover / release 控制。

## 当前覆盖

- run review service: `src/server/paac-run-review.ts`
- run review API: `src/app/api/paac/runs/[runId]/review/route.ts`
- latest run review API: `src/app/api/paac/runs/latest/review/route.ts`
- run review 页面: `src/app/paac/runs/[runId]/review/page.tsx`
- latest run review 页面: `src/app/paac/runs/latest/review/page.tsx`
- run review 单测: `src/app/api/paac/runs/[runId]/review/route.test.ts`
- project-level side-effect ledger: `src/server/project-side-effect-ledger.ts`
- project-level side-effect API: `src/app/api/projects/[id]/side-effects/route.ts`
- project-level side-effect recovery panel: `src/app/projects/[id]/project-side-effect-ledger-panel.tsx`

## 输出形状

| 层 | 内容 |
|---|---|
| summary | run、project、agent、状态、错误、开始/结束时间 |
| evidence | task events、changed files、command evidence、side effects、recoverable file writes |
| control | takeover / release workflow ownership |
| latest entry | `GET /api/paac/runs/latest/review` for the most recent run |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/runs/[runId]/review/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这是 run 级别证据聚合，不是新的 DB review state。
2. 它把 run review 和 workflow ownership 分开，避免把审批语义和工作流语义混在一起。
