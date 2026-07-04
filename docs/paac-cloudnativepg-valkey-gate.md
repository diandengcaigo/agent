# PAAC-133 CloudNativePG / Valkey Gate

更新时间：2026-06-28

## 目的

把 `PAAC-133` 的数据层 / 缓存层升级诉求收束成一张门禁页，明确当前仓库还没有 CloudNativePG / Valkey，也不应把 SQLite first 误写成已经完成集群级迁移。

## 当前状态

- SQLite first 仍是默认运行时。
- CloudNativePG 相关控制器未接入。
- Valkey 相关依赖未接入。
- 本地控制面仍是当前数据层 / 缓存层证据来源。
- `/api/paac/cloudnativepg-valkey-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已有 CloudNativePG / Valkey gate 面板。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| SQLite-first runtime | 默认仍是本地 SQLite | `pass` |
| CloudNativePG controller | controller / chart 存在 | `warn` |
| Valkey dependency | Valkey 依赖存在 | `warn` |
| Cluster-level HA plan | 数据层升级计划已文档化 | `warn` |

## 执行顺序

1. 先确认当前仓库仍以 SQLite first 为主。
2. 再查看 [`docs/paac-cloudnativepg-valkey.md`](./paac-cloudnativepg-valkey.md) 和 [`docs/paac-cloudnativepg-valkey-operator.md`](./paac-cloudnativepg-valkey-operator.md)。
3. 如果未来要做集群化，再补 controller / values / migration / rollback。

## 记录规则

- `pass` 只表示本地单机数据层可复核。
- `warn` 表示 CloudNativePG / Valkey 还没进入当前交付形态。

## 验收模板

- [x] `docs/paac-cloudnativepg-valkey.md` 已写清边界和非目标。
- [x] `docs/paac-cloudnativepg-valkey-operator.md` 已写成现场操作手册。
- [x] `docs/paac-cloudnativepg-valkey-gate.md` 可作为操作手册。
- [x] `/api/paac/cloudnativepg-valkey-gate` 可返回 gate JSON。
- [x] `/management/paac` 或推进首页不会把集群级数据层误写成当前完成项。

## 关联

- [`docs/paac-cloudnativepg-valkey.md`](./paac-cloudnativepg-valkey.md)
- [`docs/paac-cloudnativepg-valkey-operator.md`](./paac-cloudnativepg-valkey-operator.md)
- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
