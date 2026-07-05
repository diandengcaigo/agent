# PAAC-159 OpenAI Agents SDK Adapter Gate

更新时间：2026-06-28

## 目的

把 `PAAC-159` 收成一张门禁页，明确 OpenAI Agents SDK 标准化现在已经复核了什么，以及哪些条件下才算真的可以进入试点。

## 当前状态

- 现有 `custom` / `codex` provider 路径仍然是默认运行方式。
- OpenAI Agents SDK 仍然只是候选 adapter contract。
- runtime provider catalog 和 runtime port boundary 已存在。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Existing provider paths | `custom` / `codex` 路径仍可用 | `pass` |
| Runtime port boundary | `PAAC-157` 已固定 runtime port | `pass` |
| LangGraph contract | `PAAC-158` 已固定 workflow 标准化边界 | `pass` |
| OpenAI SDK contract | OpenAI Agents SDK 适配边界已说明 | `pass` |
| SDK wiring | OpenAI Agents SDK wiring 已接入 | `warn` |

## 执行顺序

1. 查看 [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)。
2. 查看 [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)。
3. 查看 [`docs/paac-openai-agents-sdk-adapter-evidence.md`](./paac-openai-agents-sdk-adapter-evidence.md)。
4. 如果要做试点，再单独把 OpenAI Agents SDK adapter 拆成实现 PR。

## 记录规则

- `pass` 只表示标准化边界已明确。
- `warn` 只表示 SDK wiring 仍未接入。
- 任何改变现有 provider 路径的动作，都要重新做门禁复核。

## 验收模板

- [x] `docs/paac-openai-agents-sdk-adapter.md` 已说明边界和非目标。
- [x] `docs/paac-openai-agents-sdk-adapter-gate.md` 可作为操作手册。
- [x] `docs/paac-openai-agents-sdk-adapter-operator.md` 已把现场执行表补齐。
- [x] `docs/paac-openai-agents-sdk-adapter-evidence.md` 已挂好证据入口。
- [x] `custom` / `codex` 现有 provider 路径不受影响。

## 关联

- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`docs/paac-openai-agents-sdk-adapter-operator.md`](./paac-openai-agents-sdk-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)
