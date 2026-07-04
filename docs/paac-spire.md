# PAAC-137 SPIRE Boundary

更新时间：2026-06-28

## 目的

把工作负载身份系统的边界先固定下来，明确当前仓库为什么还没有引入 SPIRE，以及未来什么时候才应该把 workload identity 迁到 SPIRE。

## 当前现实

- 当前仓库已有 agent identity、tenant identity 和 release identity 的本地边界。
- 当前仓库没有 SPIRE、SPIFFE 或工作负载证书颁发控制面。
- 当前仓库的身份治理仍然以本地控制面和显式字段为主。

## 决策

1. 当前仓库继续不引入 SPIRE 作为默认 workload identity。
2. SPIRE 只作为未来工作负载身份和证书分发选项，不作为当前完成条件。
3. 只有当工作负载间需要统一、可轮换、可验证的身份链路时，再开始迁移。

## 需要 SPIRE 的场景

- 需要工作负载 mTLS 与身份绑定。
- 需要跨服务统一证书轮换。
- 需要把服务间身份从本地字段升级到平台级 identity layer。

## 不做的事情

- 不把当前本地 identity 字段误写成已经接入 SPIRE。
- 不为了未来工作负载身份迁移提前引入不必要的控制器依赖。
- 不把文档边界写成已完成迁移。

## 推荐顺序

1. 保持本地 identity 作为当前默认实现。
2. 如果后续真的要上 SPIRE，再先定义证书颁发、绑定和回滚边界。
3. 再考虑把 SPIRE 接到服务间通信。

## 关联

- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-spire-operator.md`](./paac-spire-operator.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
