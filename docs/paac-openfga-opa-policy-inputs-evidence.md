# PAAC-136 OpenFGA / OPA Policy Inputs Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-136` 的 policy inputs 证据单独收口，区分本地权限边界和未来 policy engine。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Agent identity | `agentId` 作为主体主键 | `pass` |
| Workspace scope | `workspacePathAllowlist` / effective workspace 可复核 | `pass` |
| Tool surface | `toolNames` / adapter tool surface 可复核 | `pass` |
| Handoff risk | handoff risk policy 可复核 | `pass` |
| Command approval | command approval / blacklist 可复核 | `pass` |
| Task event evidence | task events 可作为审计证据 | `pass` |
| Policy engine wiring | OpenFGA / OPA wiring | `warn` |

## 可点击证据

- [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-security-test-suite.md`](./paac-security-test-suite.md)
- [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md)
- [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md)
- [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md)
- [`docs/paac-openfga-opa-policy-inputs-gate.md`](./paac-openfga-opa-policy-inputs-gate.md)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 tenant isolation / security suite / OpenFGA / OPA 入口。
3. 打开 [`docs/paac-openfga-opa-policy-inputs-gate.md`](./paac-openfga-opa-policy-inputs-gate.md)。
4. 打开 [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Agent identity | `pass / fail` | `________________` |
| Workspace scope | `pass / fail` | `________________` |
| Tool surface | `pass / fail` | `________________` |
| Handoff risk | `pass / fail` | `________________` |
| Command approval | `pass / fail` | `________________` |
| Policy engine wiring | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 policy inputs 已固定。
- `warn` 只表示 policy engine 还没接入。
- 没有证据入口的 inputs 说明，不算完成。
