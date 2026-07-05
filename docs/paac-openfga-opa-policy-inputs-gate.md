# PAAC-136 OpenFGA / OPA Policy Inputs Gate

更新时间：2026-06-28

## 目的

把 `PAAC-136` 的 policy inputs 收成一张门禁页，明确当前已经复核的是哪些输入，以及哪些条件下才算能进入外部 policy engine 选型。

## 当前状态

- 本地权限边界已存在。
- policy inputs 还没有映射到外部 policy engine。
- policy engine wiring 仍然为空。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Agent identity | `agentId` 作为主体主键 | `pass` |
| Workspace scope | `workspacePathAllowlist` / effective workspace 可复核 | `pass` |
| Tool surface | `toolNames` / adapter tool surface 可复核 | `pass` |
| Handoff risk | handoff risk policy 可复核 | `pass` |
| Command approval | command approval / blacklist 可复核 | `pass` |
| Task event evidence | task events 可作为审计证据 | `pass` |
| Policy engine wiring | OpenFGA / OPA wiring 存在 | `warn` |

## 执行顺序

1. 查看 [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)。
2. 查看 [`docs/paac-openfga-opa-policy-inputs-evidence.md`](./paac-openfga-opa-policy-inputs-evidence.md)。
3. 打开 [`/management/paac`](/management/paac) 复核 tenant isolation / security suite / OpenFGA / OPA 入口。
4. 如果要接 policy engine，再把这组 inputs 作为固定 contract。

## 记录规则

- `pass` 只表示输入已经标准化。
- `warn` 只表示 policy engine wiring 还没有接入。
- 任何没有输入定义的策略实现，都不算完成。

## 验收模板

- [ ] `docs/paac-openfga-opa-policy-inputs.md` 已说明边界和非目标。
- [ ] `docs/paac-openfga-opa-policy-inputs-gate.md` 可作为操作手册。
- [ ] `docs/paac-openfga-opa-policy-inputs-evidence.md` 已挂好证据入口。
- [ ] policy inputs 不等于 policy engine。

## 关联

- [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md)
- [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md)
- [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md)
- [`docs/paac-openfga-opa-evidence.md`](./paac-openfga-opa-evidence.md)
