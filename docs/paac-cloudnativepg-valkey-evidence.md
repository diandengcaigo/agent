# PAAC-133 CloudNativePG / Valkey Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-133` 的数据层 / 缓存层证据单独收口，区分当前本地 SQLite 证据和未来集群级证据。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| SQLite first | 默认运行时仍为本地 SQLite | `pass` |
| Local bootstrap | 本地 bootstrap / build / gate 可复核 | `pass` |
| CloudNativePG plan | 集群级迁移计划 | `warn` |
| Valkey plan | 缓存层迁移计划 | `warn` |
| Cluster runtime | 集群级运行证据 | `warn` |

## 可点击证据

- [`docs/paac-postgresql-bootstrap.md`](./paac-postgresql-bootstrap.md)
- [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md)
- [`src/server/paac-postgresql-bootstrap-gate.ts`](../src/server/paac-postgresql-bootstrap-gate.ts)
- [`docs/paac-cloudnativepg-valkey.md`](./paac-cloudnativepg-valkey.md)
- [`docs/paac-cloudnativepg-valkey-operator.md`](./paac-cloudnativepg-valkey-operator.md)
- [`docs/paac-cloudnativepg-valkey-gate.md`](./paac-cloudnativepg-valkey-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 看 PostgreSQL bootstrap gate 仍然是 SQLite first。
3. 打开 [`docs/paac-cloudnativepg-valkey-gate.md`](./paac-cloudnativepg-valkey-gate.md)。
4. 如果未来真的要上 CloudNativePG / Valkey，再补集群级证据。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| SQLite first | `pass / fail` | `________________` |
| Local bootstrap | `pass / fail` | `________________` |
| CloudNativePG plan | `pass` | `已收口` |
| Valkey plan | `pass` | `已收口` |
| Cluster runtime | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地数据层可复核。
- `warn` 只表示集群级数据层还未接入。
- 任何没有证据入口的数据层说明，都不算完成。
