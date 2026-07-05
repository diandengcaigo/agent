# PAAC-135 OpenBao / ESO Boundary

更新时间：2026-06-28

## 目的

把动态 secret 平台边界先固定下来，明确当前仓库为什么还没有引入 OpenBao / ESO，以及未来什么时候才应该把 secret 管理迁到外部平台。

## 当前现实

- 当前仓库已经有本地 API key、OAuth secret、webhook secret 和配置表字段。
- 当前仓库没有 OpenBao、ESO 或动态 secret platform wiring。
- 当前仓库的 secret 处理仍然以本地配置、DB 和环境变量边界为主。

## 决策

1. 当前仓库继续不引入 OpenBao / ESO 作为默认 secret 平台。
2. OpenBao / ESO 只作为未来动态 secret 选项，不作为当前完成条件。
3. 只有当本地 secret 管理已难以满足轮换、分发和审计时，再开始迁移。

## 需要 secret platform 的场景

- 需要统一轮换和分发 API key / webhook secret。
- 需要动态注入短期 secret。
- 需要把 secret 审计从本地配置扩展到平台级控制。

## 不做的事情

- 不把当前本地 secret 存储误写成已经接入 OpenBao / ESO。
- 不为了未来 secret 平台迁移提前引入不必要的控制器依赖。
- 不把文档边界写成已完成迁移。

## 推荐顺序

1. 保持本地配置和环境变量边界作为当前默认实现。
2. 如果后续真的要上 secret platform，再先定义轮换、分发和回滚边界。
3. 再考虑把平台能力接到 API key / webhook / OAuth secret。

## 关联

- [`docs/paac-openbao-eso-operator.md`](./paac-openbao-eso-operator.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
