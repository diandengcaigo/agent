# PAAC K8s / Rollout Expansion

更新时间：2026-06-30

## 目标

把 Helm、GitOps、CloudNativePG / Valkey 以及 bootstrap 边界收成一个可以单独读取的扩展摘要，方便后续真的切到集群化时再往下拆 controller、chart 和 values。

## 当前覆盖

- rollout expansion summary：`src/server/paac-k8s-rollout-expansion.ts`
- summary API：`src/app/api/paac/k8s-rollout-expansion/route.ts`
- 单测：`src/server/paac-k8s-rollout-expansion.test.ts`
- Helm 边界：`docs/paac-helm-chart.md`
- GitOps 边界：`docs/paac-gitops-rollouts.md`
- 数据层边界：`docs/paac-cloudnativepg-valkey.md`
- bootstrap 边界：`docs/paac-postgresql-bootstrap-gate.md`

## 输出形状

| 层 | 内容 |
|---|---|
| helm | Helm chart、values、gate 和 operator 信号 |
| gitops | GitOps / rollout 的边界、证据和 gate 信号 |
| data layer | CloudNativePG / Valkey 的边界、gate 和 operator 信号 |
| rollout resources | bootstrap / freeze / scaffold 的可用信号 |

## 运行方式

```bash
pnpm vitest run src/server/paac-k8s-rollout-expansion.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这条线已经能单独读出 K8s / rollout 相关边界，不需要再从一堆文档里手工拼。
2. 当前仍然是未来态摘要，不代表集群化已经完成。
3. 真正进入 rollout 时，还需要补 controller、迁移路径和实际证据回写。
