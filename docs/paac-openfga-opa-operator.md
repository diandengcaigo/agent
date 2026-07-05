# PAAC-136 OpenFGA / OPA Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-136` 收成一张现场操作手册。
这页只回答三个问题：

1. 当前仓库里已经有哪些可复核的本地权限边界。
2. policy engine 未来需要哪些标准化输入。
3. 什么时候才该考虑接 OpenFGA / OPA。

## 当前实现

- [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md)
- [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md)
- [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md)
- [`docs/paac-openfga-opa-evidence.md`](./paac-openfga-opa-evidence.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看权限 / 隔离 / 安全边界入口。
3. 打开 [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md) 复核 policy inputs。
4. 打开 [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md) 复核门禁状态。
5. 打开 [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md) 对照当前本地边界。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Agent identity | `已收口` | `agentId` | 主体标识可复核 |
| Workspace scope | `已收口` | `workspacePathAllowlist` | 工作区边界可复核 |
| Tool surface | `已收口` | `toolNames` | 工具边界可复核 |
| Handoff risk | `已收口` | handoff risk policy | 风险分级可复核 |
| Command approval | `已收口` | command approval / blacklist | 命令边界可复核 |
| Policy engine wiring | `未接入` | OpenFGA / OPA runtime | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地权限边界可复核。
- `warn` 只表示 policy engine 还没接入。
- `fail` 表示主体、工作区、工具、handoff 或命令边界有一项不可复核。

## 什么时候升级到 OpenFGA / OPA

- 需要统一跨项目、跨工作区、跨角色的策略判定。
- 需要集中审计 policy decision。
- 需要把本地边界逐步迁移到外部策略引擎。

## 不做的事

- 不把本地权限边界写成已经接入 OpenFGA / OPA。
- 不把 policy inputs 当成 policy engine 实现。
- 不为了接外部引擎破坏现有 handoff、command、workspace 边界。

## 验收模板

- [ ] `/management/paac` 能直接看到权限 / 隔离 / 安全边界入口。
- [x] `docs/paac-openfga-opa-policy-inputs.md` 已写清 policy inputs。
- [x] `docs/paac-openfga-opa-gate.md` 可以作为门禁页。
- [x] `warn` 和 `pass` 的语义没有混淆。

## 关联

- [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md)
- [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md)
- [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md)
- [`docs/paac-openfga-opa-evidence.md`](./paac-openfga-opa-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
