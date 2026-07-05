# PAAC OpenFGA / OPA Gate

更新时间：2026-06-28

## 目的

把 `PAAC-136` 收成一张门禁页，明确当前仓库已经具备哪些本地权限边界，以及什么时候才需要把边界交给 OpenFGA / OPA。

## 当前状态

- 本地 permission isolation 已存在。
- handoff risk / command approval / workspace allowlist 已存在。
- OpenFGA / OPA runtime wiring 尚未接入。
- `/api/paac/openfga-opa-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已有 OpenFGA / OPA gate 面板。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Agent permission isolation | 本地边界可复核 | `pass` |
| Handoff risk policy | high/medium/low 风险可解释 | `pass` |
| Command approval | 命令执行边界可复核 | `pass` |
| Workspace allowlist | 工作区边界可复核 | `pass` |
| Policy engine wiring | OpenFGA / OPA wiring 存在 | `warn` |

## 执行顺序

1. 查看 [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)。
2. 查看 [`docs/paac-openfga-opa-operator.md`](./paac-openfga-opa-operator.md)。
3. 打开 [`/management/paac`](/management/paac) 复核 tenant isolation / low-risk tool slice / security suite。
4. 查看 [`docs/paac-security-test-suite.md`](./paac-security-test-suite.md)。
5. 如果需要集中策略引擎，再把 OpenFGA / OPA 作为下一阶段选项。

## 记录规则

- `warn` 表示还没有 OpenFGA / OPA runtime wiring。
- `pass` 只表示本地权限边界可复核，不代表外部 policy engine 已上线。
- 任何跨项目、跨工作区、跨角色策略，都要先保留证据和可回滚路径。

## 验收模板

- [x] `docs/paac-openfga-opa.md` 已写清边界和非目标。
- [x] `docs/paac-openfga-opa-operator.md` 已写成现场操作手册。
- [x] `docs/paac-openfga-opa-gate.md` 可作为操作手册。
- [x] `/management/paac` 能看见现有权限 / 隔离 / 安全边界入口。
- [x] `/api/paac/openfga-opa-gate` 可返回 gate JSON。
- [x] OpenFGA / OPA wiring 未接入时，门禁状态明确显示 `warn`。

## 关联

- [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md)
- [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md)
- [`docs/paac-openfga-opa-policy-inputs-gate.md`](./paac-openfga-opa-policy-inputs-gate.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
