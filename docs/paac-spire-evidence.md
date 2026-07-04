# PAAC-137 SPIRE Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-137` 的工作负载身份证据单独收口，区分当前本地 identity 边界和未来 SPIRE 的外部证据。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Local identity boundary | 本地 identity 边界可复核 | `pass` |
| Tenant / release identity | 租户与发布身份可复核 | `pass` |
| Workload identity plan | 工作负载身份计划 | `warn` |
| SPIRE runtime | SPIRE 运行证据 | `warn` |
| mTLS binding | mTLS 绑定证据 | `warn` |

## 可点击证据

- [`docs/paac-agent-release-run.md`](./paac-agent-release-run.md)
- [`docs/paac-tenant-context.md`](./paac-tenant-context.md)
- [`docs/paac-tenant-isolation-suite.md`](./paac-tenant-isolation-suite.md)
- [`docs/paac-spire.md`](./paac-spire.md)
- [`docs/paac-spire-operator.md`](./paac-spire-operator.md)
- [`docs/paac-spire-gate.md`](./paac-spire-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 tenant / release identity 入口。
3. 打开 [`docs/paac-spire-gate.md`](./paac-spire-gate.md)。
4. 如果未来引入工作负载身份，再补 SPIRE 证据。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Local identity boundary | `pass` | `已收口` |
| Tenant / release identity | `pass` | `已收口` |
| Workload identity plan | `pass` | `已收口` |
| SPIRE runtime | `warn` | `未接入` |
| mTLS binding | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地 identity 边界可复核。
- `warn` 只表示 SPIRE 还未接入。
- 任何没有证据入口的 workload identity 说明，都不算完成。
