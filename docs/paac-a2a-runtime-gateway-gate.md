# PAAC-160 A2A Runtime Gateway Gate

更新时间：2026-06-28

## 目的

把 `PAAC-160` 收成一张门禁页，明确 A2A gateway 现在已经复核了什么，以及哪些条件下才算真的可以进入试点。

## 当前状态

- 内建 orchestrator 仍然是默认路径。
- LangGraph / OpenAI Agents SDK 仍然只是候选标准化 contract。
- A2A runtime gateway 仍然只是候选 external gateway contract。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Default orchestrator | 当前仓库仍以内建 orchestrator 为默认 | `pass` |
| Runtime port boundary | `PAAC-157` 已固定 runtime port | `pass` |
| Adapter standardization | `PAAC-158` / `PAAC-159` 已固定 adapter contract | `pass` |
| A2A gateway contract | A2A gateway 边界已说明 | `pass` |
| Gateway wiring | A2A runtime gateway wiring 已接入 | `warn` |

## 执行顺序

1. 查看 [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)。
2. 查看 [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)。
3. 查看 [`docs/paac-openai-agents-sdk-adapter-gate.md`](./paac-openai-agents-sdk-adapter-gate.md)。
4. 查看 [`docs/paac-a2a-runtime-gateway-evidence.md`](./paac-a2a-runtime-gateway-evidence.md)。

## 记录规则

- `pass` 只表示 gateway contract 已明确。
- `warn` 只表示 gateway wiring 仍未接入。
- 任何改变现有调度边界的动作，都要重新做门禁复核。

## 验收模板

- [x] `docs/paac-a2a-runtime-gateway.md` 已说明边界和非目标。
- [x] `docs/paac-a2a-runtime-gateway-gate.md` 可作为操作手册。
- [x] `docs/paac-a2a-runtime-gateway-operator.md` 已把现场执行表补齐。
- [x] `docs/paac-a2a-runtime-gateway-evidence.md` 已挂好证据入口。
- [x] A2A gateway 不影响现有 orchestrator 默认路径。

## 关联

- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-a2a-runtime-gateway-operator.md`](./paac-a2a-runtime-gateway-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)
- [`docs/paac-openai-agents-sdk-adapter-gate.md`](./paac-openai-agents-sdk-adapter-gate.md)
