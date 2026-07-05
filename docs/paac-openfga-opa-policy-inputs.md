# PAAC-136 OpenFGA / OPA Policy Inputs

更新时间：2026-06-28

## 目的

把未来 policy engine 需要的决策输入单独固定下来，避免后续接 OpenFGA / OPA 时才临时拼凑 agent、workspace、handoff 和 command 的上下文。

## 当前现实

- 本地权限边界已经存在，并由 `agent permission isolation`、`handoff risk`、`command approval`、`workspace allowlist` 和 task event 审计流支撑。
- 当前仓库没有 OpenFGA / OPA runtime wiring。
- 需要 policy engine 的不是“有没有权限”，而是“哪些决策输入应当标准化为统一 policy contract”。

## 必须固定的输入

| 输入 | 说明 | 当前来源 |
|---|---|---|
| Agent identity | 用于鉴别主体，不使用 display name 作为策略主键 | `agentId` |
| Workspace scope | 决定 agent 可以访问的工作区范围 | `workspacePathAllowlist` / effective workspace |
| Tool surface | 决定可以调用哪些工具 | `toolNames` / adapter tool surface |
| Handoff risk | 决定自动派发还是人工批准 | handoff risk policy |
| Command approval | 决定 bash / command 是否可执行 | command approval / blacklist |
| Task event evidence | 决定策略结果如何被审计 | task events |

## 决策口径

1. policy engine 只处理固定输入，不重新发明权限语义。
2. 任何跨项目、跨工作区、跨角色策略，都应从这些输入组合出发。
3. 当前仓库仍以内建边界为默认实现，policy engine 只是未来选项。

## 不做的事情

- 不把 policy inputs 写成已经接入 OpenFGA / OPA。
- 不把 agent/workspace/tool/handoff 的本地边界拆掉再重建。
- 不在没有证据入口时把策略输入当成策略引擎实现。

## 推荐顺序

1. 保留本地权限边界。
2. 固定 policy inputs。
3. 再评估是否把这些输入映射到 OpenFGA / OPA。

## 关联

- [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md)
- [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md)
- [`docs/paac-openfga-opa-evidence.md`](./paac-openfga-opa-evidence.md)
- [`docs/security/agent-permission-isolation.md`](./security/agent-permission-isolation.md)
- [`docs/paac-security-test-suite.md`](./paac-security-test-suite.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
