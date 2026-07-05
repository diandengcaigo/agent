# PAAC-133 CloudNativePG / Valkey Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-133` 收成一张现场操作手册。
这页只回答三件事：

1. 当前仓库为什么仍然以 SQLite / 本地缓存语义为主。
2. 什么时候才需要把数据层或缓存层升级到集群级。
3. 集群化之前要先确认哪些边界和回滚路径。

## 当前实现

- [`docs/paac-cloudnativepg-valkey.md`](./paac-cloudnativepg-valkey.md)
- [`docs/paac-cloudnativepg-valkey-gate.md`](./paac-cloudnativepg-valkey-gate.md)
- [`docs/paac-cloudnativepg-valkey-evidence.md`](./paac-cloudnativepg-valkey-evidence.md)
- [`docs/paac-postgresql-bootstrap.md`](./paac-postgresql-bootstrap.md)
- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 PostgreSQL bootstrap gate 仍然是否是 SQLite first。
3. 打开 [`docs/paac-cloudnativepg-valkey-gate.md`](./paac-cloudnativepg-valkey-gate.md) 复核门禁。
4. 打开 [`docs/paac-cloudnativepg-valkey-evidence.md`](./paac-cloudnativepg-valkey-evidence.md) 复核证据分层。
5. 只要没有明确的集群化需求，就继续把状态写成 `warn`。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| SQLite first | `________` | `docs/paac-postgresql-bootstrap-gate.md` | 默认运行时仍是本地 SQLite |
| Local bootstrap | `________` | `src/db/bootstrap.ts` | 本地 bootstrap / build / gate 可复核 |
| CloudNativePG plan | `已收口` | `docs/paac-cloudnativepg-valkey.md` | 只代表升级计划 |
| Valkey plan | `已收口` | `docs/paac-cloudnativepg-valkey.md` | 只代表升级计划 |
| Cluster runtime | `未接入` | 集群 / controller / chart | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地数据层可复核。
- `warn` 只表示集群级数据层还未接入。
- `fail` 表示本地数据层本身不可复核。

## 不做的事

- 不把 SQLite first 误写成集群级迁移完成。
- 不把本地 token / summary 计数误写成外部缓存平台。
- 不为了未来集群化提前引入不必要的控制器依赖。

## 什么时候升级到 CloudNativePG / Valkey

- 需要 PostgreSQL 集群级高可用。
- 需要统一缓存层并支持多实例共享。
- 需要把数据层故障域从本地单机扩展到集群级。

## 验收模板

- [x] `docs/paac-cloudnativepg-valkey.md` 已写清边界和非目标。
- [x] `docs/paac-cloudnativepg-valkey-gate.md` 已写清门禁与执行顺序。
- [x] `docs/paac-cloudnativepg-valkey-evidence.md` 已把本地证据和集群证据分开。
- [x] `/management/paac` 不会把集群级数据层误写成当前完成项。

## 关联

- [`docs/paac-cloudnativepg-valkey.md`](./paac-cloudnativepg-valkey.md)
- [`docs/paac-cloudnativepg-valkey-gate.md`](./paac-cloudnativepg-valkey-gate.md)
- [`docs/paac-cloudnativepg-valkey-evidence.md`](./paac-cloudnativepg-valkey-evidence.md)
- [`docs/paac-postgresql-bootstrap.md`](./paac-postgresql-bootstrap.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
