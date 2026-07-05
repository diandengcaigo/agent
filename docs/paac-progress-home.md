# PAAC Progress Home

更新时间：2026-07-03

## 当前落点

| 主题 | 入口 | 说明 |
|---|---|---|
| Worker console doc | [`docs/paac-worker-console.md`](./paac-worker-console.md) | 看统一控制面的 JSON 和落位说明。 |
| PAAC console page | [`src/app/paac/page.tsx`](../src/app/paac/page.tsx) | 看 workers / workspaces / review 的页面入口。 |
| Project wizard | [`src/app/projects/new/page.tsx`](../src/app/projects/new/page.tsx) | 看新项目创建向导。 |
| Project index | [`src/app/projects/page.tsx`](../src/app/projects/page.tsx) | 看所有项目和下钻入口。 |
| Project dashboard | [`src/app/projects/[id]/page.tsx`](../src/app/projects/[id]/page.tsx) | 看项目 scorecard、tasks、approvals、events 和 ownership 总入口。 |
| Project requirements | [`src/app/projects/[id]/requirements/page.tsx`](../src/app/projects/[id]/requirements/page.tsx) | 看 readiness gate、team domain、leadership、authority 和 evidence planner。 |
| Project epistemic ledger | [`src/app/projects/[id]/epistemic/page.tsx`](../src/app/projects/[id]/epistemic/page.tsx) | 看 facts / assumptions / unknowns / calibration 的项目控制面。 |
| Project decision ledger | [`src/app/projects/[id]/decision-ledger/page.tsx`](../src/app/projects/[id]/decision-ledger/page.tsx) | 看 high-risk decisions、authority boundary 和 rollback plan。 |
| Project task result reports | [`src/app/projects/[id]/task-results/page.tsx`](../src/app/projects/[id]/task-results/page.tsx) | 看 `report_task_result`、acceptance criteria 和 verification evidence。 |
| Project workspace | [`src/app/projects/[id]/workspace/page.tsx`](../src/app/projects/[id]/workspace/page.tsx) | 看 project.workspaceId、conversation binding 和 workspace recovery boundary。 |
| Project worker console | [`src/app/projects/[id]/worker-console/page.tsx`](../src/app/projects/[id]/worker-console/page.tsx) | 看 worker registry、router、claim 和 workspace 绑定。 |
| Project quality gate | [`src/app/projects/[id]/quality-gate/page.tsx`](../src/app/projects/[id]/quality-gate/page.tsx) | 看 enterprise acceptance、standard suite 和 verification gate。 |
| Project tasks | [`src/app/projects/[id]/tasks/page.tsx`](../src/app/projects/[id]/tasks/page.tsx) | 看任务看板和依赖关系。 |
| Project task DAG | [`src/app/projects/[id]/tasks/dag/page.tsx`](../src/app/projects/[id]/tasks/dag/page.tsx) | 看任务依赖图。 |
| Project approvals | [`src/app/projects/[id]/approvals/page.tsx`](../src/app/projects/[id]/approvals/page.tsx) | 看审批中心和风险分布。 |
| Project audit | [`src/app/projects/[id]/audit/page.tsx`](../src/app/projects/[id]/audit/page.tsx) | 看项目事件时间线。 |
| Project recovery | [`src/app/projects/[id]/recovery/page.tsx`](../src/app/projects/[id]/recovery/page.tsx) | 看恢复边界和 ownership takeover。 |
| Execution layer | [`docs/paac-execution-layer.md`](./paac-execution-layer.md) | 看 worker router / workspace manager 的底层证据。 |
| Worker router | [`docs/paac-worker-router.md`](./paac-worker-router.md) | 看 task claim / worktree lease 的路由切片。 |
| Workspace manager | [`docs/paac-workspace-manager.md`](./paac-workspace-manager.md) | 看 project workspace 绑定和恢复边界。 |
| Worker registry | [`docs/paac-worker-registry.md`](./paac-worker-registry.md) | 看 worker 注册、心跳和在线状态。 |
| Worktree lifecycle | [`docs/paac-worktree-lifecycle.md`](./paac-worktree-lifecycle.md) | 看 git worktree create / delete 的独立 slice。 |
| Review console | [`docs/paac-review-console.md`](./paac-review-console.md) | 看 review cycle 的 PAAC 控制台入口。 |
| Run review | [`docs/paac-run-review.md`](./paac-run-review.md) | 看单个 run 的证据聚合和 takeover / release。 |
| Latest run review | [`docs/paac-run-review.md`](./paac-run-review.md) | 看最新 run 的证据聚合入口。 |
| Workspace maintenance | [`docs/paac-workspace-maintenance.md`](./paac-workspace-maintenance.md) | 看 validation cleanup 的 dry-run / apply。 |
