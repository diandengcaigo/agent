# PAAC-136 OpenFGA / OPA Boundary

更新时间：2026-06-28

## 目的

把权限 / 策略边界固定下来，明确当前仓库已经有哪些本地边界，未来哪些能力才需要上 OpenFGA / OPA 这类 policy engine。

## 当前现实

- 当前仓库已经有 agent permission isolation、handoff risk、command approval、workspace allowlist 和 task event 审计流。
- 这些边界已经能覆盖一部分权限判定，不需要先上外部 policy engine 才能工作。
- 目前没有 OpenFGA / OPA runtime wiring。

## 决策

1. 继续保留本地权限边界作为当前默认实现。
2. OpenFGA / OPA 只作为未来 policy engine 选项，不作为当前交付目标。
3. 当前仓库不承诺把所有权限判定一次性迁移到外部策略引擎。

## 可保留的边界

- agentId 作为身份主键，display name 只作为展示。
- toolNames 和 workspacePathAllowlist 作为当前本地边界输入。
- handoff risk 继续作为高低风险入口。
- command approval 继续作为执行边界。
- task events 继续作为审计证据。

## 需要 policy engine 的场景

- 统一跨项目、跨工作区、跨角色的策略判定。
- 需要集中审计 policy decision 的场景。
- 需要把权限表达从本地规则逐步迁移到外部引擎的场景。

## 不做的事情

- 不把当前本地边界伪装成已接入 OpenFGA / OPA。
- 不为了引入 policy engine 破坏现有 handoff / command / workspace 边界。
- 不把文档边界写成已完成迁移。

## 推荐顺序

1. 保留现有本地边界和审计流。
2. 把 policy engine 需要的决策输入固定下来。
3. 再评估是否把 OpenFGA / OPA 接入为独立策略层。
4. 最后才考虑替换本地规则。

## 关联

- [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-security-test-suite.md`](./paac-security-test-suite.md)
- [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md)
- [`docs/paac-openfga-opa-policy-inputs-gate.md`](./paac-openfga-opa-policy-inputs-gate.md)
- [`docs/paac-openfga-opa-policy-inputs-evidence.md`](./paac-openfga-opa-policy-inputs-evidence.md)
- [`docs/paac-openfga-opa-operator.md`](./paac-openfga-opa-operator.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
