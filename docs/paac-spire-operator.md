# PAAC-137 SPIRE Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-137` 收成一张现场操作手册。
这页只回答三个问题：

1. 当前仓库为什么仍然以本地 identity 为主。
2. 什么时候才需要把 workload identity 迁到 SPIRE。
3. 迁移前要先确认哪些 mTLS、证书绑定和回滚边界。

## 当前实现

- [`docs/paac-spire.md`](./paac-spire.md)
- [`docs/paac-spire-gate.md`](./paac-spire-gate.md)
- [`docs/paac-spire-evidence.md`](./paac-spire-evidence.md)
- [`docs/paac-tenant-context.md`](./paac-tenant-context.md)
- [`docs/paac-tenant-isolation-suite.md`](./paac-tenant-isolation-suite.md)
- [`docs/paac-agent-release-run.md`](./paac-agent-release-run.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 tenant identity / release identity 相关入口。
3. 打开 [`docs/paac-spire-gate.md`](./paac-spire-gate.md) 复核门禁。
4. 打开 [`docs/paac-spire-evidence.md`](./paac-spire-evidence.md) 复核证据分层。
5. 只要没有 SPIRE runtime，就继续把状态写成 `warn`。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Local identity boundary | `已收口` | `docs/paac-tenant-context.md` | 本地 identity 边界可复核 |
| Tenant / release identity | `已收口` | `docs/paac-agent-release-run.md` | 租户与发布身份可复核 |
| Workload identity plan | `已收口` | `docs/paac-spire.md` | 只代表迁移计划 |
| SPIRE runtime | `未接入` | SPIRE runtime | 只有接入后才可填 `pass` |
| mTLS binding | `未接入` | SPIRE runtime | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地 identity 边界可复核。
- `warn` 只表示 SPIRE 还没接入。
- `fail` 表示本地 identity 边界本身不可复核。

## 不做的事

- 不把本地 identity 字段误写成已经接入 SPIRE。
- 不为了未来 workload identity 迁移提前引入不必要的控制器依赖。
- 不把文档边界写成已完成迁移。

## 什么时候升级到 SPIRE

- 需要工作负载 mTLS 与身份绑定。
- 需要跨服务统一证书轮换。
- 需要把服务间身份从本地字段升级到平台级 identity layer。

## 验收模板

- [x] `docs/paac-spire.md` 已写清边界和非目标。
- [x] `docs/paac-spire-gate.md` 已写清门禁与执行顺序。
- [x] `docs/paac-spire-evidence.md` 已把本地证据和平台证据分开。
- [x] `docs/paac-spire-operator.md` 已把现场执行表补齐。
- [x] `/management/paac` 不会把工作负载身份误写成当前完成项。

## 关联

- [`docs/paac-spire.md`](./paac-spire.md)
- [`docs/paac-spire-gate.md`](./paac-spire-gate.md)
- [`docs/paac-spire-evidence.md`](./paac-spire-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
