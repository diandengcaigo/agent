# PAAC-133 CloudNativePG / Valkey Boundary

更新时间：2026-06-28

## 目的

把集群级数据层和缓存层升级的边界先固定下来，明确当前仓库为什么仍然以 SQLite / 本地缓存语义为主，以及未来什么时候才适合引入 CloudNativePG / Valkey。

## 当前现实

- 当前仓库仍以 SQLite / `better-sqlite3` 作为默认运行时。
- 当前仓库没有 CloudNativePG、PostgreSQL 集群控制器，也没有 Valkey 依赖。
- 当前仓库的缓存相关口径仍然是本地 token / summary 级别，不是外部缓存集群。

## 决策

1. 当前仓库继续不引入 CloudNativePG / Valkey 作为默认基础设施。
2. CloudNativePG / Valkey 只作为未来 HA 数据层与缓存层扩展选项，不作为当前完成条件。
3. 只有当本地单机数据层和缓存边界已经成为瓶颈时，再开始集群化改造。

## 需要引入的场景

- 需要 PostgreSQL 集群级高可用。
- 需要统一缓存层并支持多实例共享。
- 需要把数据层故障域从本地单机扩展到集群级。

## 不做的事情

- 不把当前 SQLite first 误写成已经完成集群级迁移。
- 不把本地 token / summary 计数误写成外部缓存平台。
- 不为了未来集群化提前引入不必要的控制器依赖。

## 推荐顺序

1. 保持 SQLite first 和本地控制面作为当前默认实现。
2. 如果后续真的要升级，再先定义 CloudNativePG / Valkey 的边界和回滚路径。
3. 再补 chart、GitOps、数据迁移与证据链。

## 关联

- [`docs/paac-cloudnativepg-valkey-operator.md`](./paac-cloudnativepg-valkey-operator.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
