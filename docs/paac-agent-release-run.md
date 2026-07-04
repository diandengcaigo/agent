# PAAC Agent Release Run

更新时间：2026-06-28

## 目标

把当前仓库里的 agent release/run 入口收束成一套可运行、可查看、可复核的基线，作为 `PAAC-125 Agent Release/Run` 的落地结果。

## 当前覆盖

- 组合 release run 服务：`src/server/paac-release-run.ts`
- release run 单测：`src/server/paac-release-run.test.ts`
- project release API：`src/app/api/projects/[id]/release-run/route.ts`
- 上游 acceptance：`src/server/paac-enterprise-acceptance.ts`
- 上游 dossier：`src/server/paac-delivery-dossier.ts`
- release note 模板：`docs/paac-v6.0-baseline-release.md`
- release gate runbook：`docs/runbooks/paac-release-gate.md`
- acceptance / dossier / staging 手册：`docs/runbooks/paac-enterprise-acceptance.md`、`docs/runbooks/paac-delivery-dossier.md`、`docs/runbooks/paac-e3-staging-acceptance.md`、`docs/runbooks/paac-e3-staging-checklist.md`
- 控制面：`src/app/management/paac/page.tsx`
- release run suite API：`src/app/api/paac/release-run-suite/route.ts`

## 测试矩阵

| 检查项 | 预期 |
|---|---|
| Release composition | release run 由 acceptance + dossier 组合而成。 |
| Runtime identity | `projectId`、`releaseId` 和 `deploymentProfile` 在链路中保持显式。 |
| Documentation trail | 发布模板、runbook 和 staging 检查清单都能点到。 |
| Control surface | `/management/paac` 能继续看到 release run 的操作入口。 |

## 运行方式

```bash
pnpm test src/server/paac-release-run.test.ts src/server/paac-release-run-suite.test.ts
pnpm typecheck
pnpm lint
```

## 验收口径

1. release run 不是单独跑 acceptance 或 dossier，而是明确组合两者。
2. release metadata、project identity 和 profile 不能丢。
3. release note 模板和 runbook 能直接支撑后续发布记录。
4. 控制台里能直接找到 release run 的操作入口。
