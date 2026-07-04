# PAAC-136 OpenFGA / OPA Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-136` 的权限 / 策略证据单独收口，区分本地已实现的权限边界和未来才会接入的 policy engine。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Agent identity | `agentId` 作为身份主键 | `pass` |
| Tool boundary | `toolNames` / low-risk slice 可复核 | `pass` |
| Workspace allowlist | 工作区边界可复核 | `pass` |
| Handoff risk | 高低风险入口可复核 | `pass` |
| Command approval | 命令执行边界可复核 | `pass` |
| Policy engine | OpenFGA / OPA wiring | `warn` |

## 可点击证据

- [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md)
- [`docs/paac-openfga-opa-operator.md`](./paac-openfga-opa-operator.md)
- [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md)
- [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md)
- [`docs/paac-openfga-opa-policy-inputs-gate.md`](./paac-openfga-opa-policy-inputs-gate.md)
- [`docs/paac-openfga-opa-policy-inputs-evidence.md`](./paac-openfga-opa-policy-inputs-evidence.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 tenant isolation / security suite / OpenFGA / OPA 入口。
3. 打开 [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)。
4. 打开 [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md) 复核门禁。
5. 如果真的要引入 policy engine，再补外部策略引擎证据。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Agent identity | `pass` | `已收口` |
| Tool boundary | `pass` | `已收口` |
| Workspace allowlist | `pass` | `已收口` |
| Handoff risk | `pass` | `已收口` |
| Command approval | `pass` | `已收口` |
| Policy engine | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地边界可复核。
- `warn` 只表示 policy engine 还没接入。
- 任何没有证据入口的策略说明，都不算完成。
