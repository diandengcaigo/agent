# PAAC Component Freeze / ADR / Exit Docs

更新时间：2026-06-29

## 目的

把当前仓库里新增或强化的 P0 控制点收成可检查的退出资料：
owner、替代品、迁移路径和回滚证据都必须可查。

## 范围

以下条目覆盖本轮新增的 P0 控制点，不代表整个仓库的所有历史组件都已完成同级别收口。

| 组件 | Owner | 替代品 | 迁移路径 | 回滚证据 |
|---|---|---|---|---|
| Workload identity envelope | PAAC 平台 / Security | 继续使用内部 tool auth 与 webhook HMAC | 后续可迁移到 SPIRE / mTLS 形式的 workload identity | [`src/server/workload-identity-service.ts`](../src/server/workload-identity-service.ts) / [`src/app/api/projects/[id]/workload-identity/route.ts`](../src/app/api/projects/[id]/workload-identity/route.ts) / [`src/app/api/projects/[id]/workload-identity/verify/route.ts`](../src/app/api/projects/[id]/workload-identity/verify/route.ts) |
| Agent lifecycle registry / Agent Studio | PAAC 平台 / Runtime | 继续用 agent library + 手工 seed 管理内置 Agent | 后续可迁移到独立 agent registry / release catalog | [`src/server/agent-lifecycle-service.ts`](../src/server/agent-lifecycle-service.ts) / [`src/app/api/paac/agent-lifecycle/route.ts`](../src/app/api/paac/agent-lifecycle/route.ts) / [`src/app/api/paac/agent-lifecycle/replace/route.ts`](../src/app/api/paac/agent-lifecycle/replace/route.ts) / [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx) |
| Standard acceptance suite | PAAC 平台 / QA | 继续依赖 enterprise acceptance + chaos/capacity 套件 | 后续可迁移到独立 scenario runner / release qualification service | [`src/server/paac-standard-acceptance-suite.ts`](../src/server/paac-standard-acceptance-suite.ts) / [`src/app/api/paac/standard-acceptance-suite/route.ts`](../src/app/api/paac/standard-acceptance-suite/route.ts) / [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx) |
| Agent eval gate | PAAC 平台 / QA | 继续依赖 task-result-report + enterprise acceptance | 后续可迁移到独立 verifier pool / independent evidence service | [`src/server/agent-eval-gate.ts`](../src/server/agent-eval-gate.ts) / [`src/app/api/paac/agent-eval-gate/route.ts`](../src/app/api/paac/agent-eval-gate/route.ts) / [`docs/paac-agent-eval-gate.md`](./paac-agent-eval-gate.md) |
| Service catalog | PAAC 平台 / Command Center | 继续依赖 decision ledger + 手工契约文档 | 后续可迁移到外部 service registry / contract catalog | [`src/server/service-catalog-service.ts`](../src/server/service-catalog-service.ts) / [`src/app/api/projects/[id]/service-catalog/route.ts`](../src/app/api/projects/[id]/service-catalog/route.ts) |
| Goal ledger / Goal graph / Drift | PAAC 平台 / Command Center | 继续依赖 project status + 手工目标文档 | 后续可迁移到独立 goal/intent registry | [`src/server/goal-ledger-service.ts`](../src/server/goal-ledger-service.ts) / [`src/app/api/projects/[id]/goal-ledger/route.ts`](../src/app/api/projects/[id]/goal-ledger/route.ts) / [`src/app/management/page.tsx`](../src/app/management/page.tsx) |
| Canonical world state / Reconciliation | PAAC 平台 / Command Center | 继续依赖事件记录 + 手工对账 | 后续可迁移到独立 world-state reconciliation service | [`src/server/world-state-service.ts`](../src/server/world-state-service.ts) / [`src/app/api/projects/[id]/world-state/route.ts`](../src/app/api/projects/[id]/world-state/route.ts) / [`src/app/management/page.tsx`](../src/app/management/page.tsx) |
| Workflow ownership / Leader election | PAAC 平台 / Runtime | 继续依赖锁、租约和项目级调度 | 后续可迁移到独立 control-plane ownership service | [`src/server/workflow-ownership-service.ts`](../src/server/workflow-ownership-service.ts) / [`src/app/api/projects/[id]/workflow-ownership/route.ts`](../src/app/api/projects/[id]/workflow-ownership/route.ts) / [`src/app/management/page.tsx`](../src/app/management/page.tsx) |
| Global admission / Fair scheduling | PAAC 平台 / Command Center | 继续依赖局部 capacity 与手工排队 | 后续可迁移到独立 global scheduler service | [`src/server/global-admission-service.ts`](../src/server/global-admission-service.ts) / [`src/app/api/paac/global-admission/route.ts`](../src/app/api/paac/global-admission/route.ts) / [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx) |
| Epistemic ledger / Unknown registry | PAAC 平台 / Command Center | 继续依赖 control evidence + 手工未知项管理 | 后续可迁移到独立 epistemic registry service | [`src/server/epistemic-ledger-service.ts`](../src/server/epistemic-ledger-service.ts) / [`src/app/api/projects/[id]/epistemic-ledger/route.ts`](../src/app/api/projects/[id]/epistemic-ledger/route.ts) / [`src/app/management/page.tsx`](../src/app/management/page.tsx) |
| Evidence planner / Info gain | PAAC 平台 / Command Center | 继续依赖人工拆解的不确定性追踪 | 后续可迁移到独立 evidence acquisition planner | [`src/server/evidence-planner-service.ts`](../src/server/evidence-planner-service.ts) / [`src/app/api/projects/[id]/evidence-planner/route.ts`](../src/app/api/projects/[id]/evidence-planner/route.ts) / [`src/app/management/page.tsx`](../src/app/management/page.tsx) |
| Attention budget | PAAC 平台 / UI | 继续依赖独立的 ask_user、pending writes、handoff 面板 | 后续可迁移到单独的 attention dashboard | [`src/components/attention-budget.tsx`](../src/components/attention-budget.tsx) / [`src/components/chat-panel.tsx`](../src/components/chat-panel.tsx) |
| Counterexample suite | PAAC 平台 / QA | 现有单元测试和企业验收仍可单独运行 | 后续可迁移到外部 mutation runner | [`src/server/counterexample-suite.test.ts`](../src/server/counterexample-suite.test.ts) / [`src/server/mutation-suite.test.ts`](../src/server/mutation-suite.test.ts) |

## 冻结原则

1. 新增 P0 控制点必须先补入口，再补验收证据，再补退出资料。
2. 任何替代品必须明确说明它覆盖不了什么。
3. 回滚证据必须指向可执行的代码或测试，而不是空泛说明。

## 关联证据

- [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md)
- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
