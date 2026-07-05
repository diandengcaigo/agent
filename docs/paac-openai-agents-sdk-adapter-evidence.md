# PAAC-159 OpenAI Agents SDK Adapter Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-159` 的 OpenAI Agents SDK 证据单独收口，区分当前已存在的 `custom` / `codex` provider 路径和后续才会接入的 SDK runtime。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Existing provider paths | `custom` / `codex` 路径仍然有效 | `pass` |
| Runtime port | `PAAC-157` 已固定 runtime port boundary | `pass` |
| Workflow standardization | `PAAC-158` 已固定 LangGraph contract | `pass` |
| OpenAI SDK contract | OpenAI Agents SDK 标准化边界已说明 | `pass` |
| OpenAI SDK wiring | 具体 wiring / adapter 还未接入 | `warn` |

## 可点击证据

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)
- [`docs/paac-openai-agents-sdk-adapter-operator.md`](./paac-openai-agents-sdk-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 复核 runtime providers 与 acceptance / dossier 信号。
3. 打开 [`docs/paac-openai-agents-sdk-adapter-gate.md`](./paac-openai-agents-sdk-adapter-gate.md)。
4. 打开 [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Existing provider paths | `pass / fail` | `________________` |
| Runtime port | `pass / fail` | `________________` |
| Workflow standardization | `pass / fail` | `________________` |
| OpenAI SDK contract | `pass / fail` | `________________` |
| OpenAI SDK wiring | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 SDK 已标准化到契约层。
- `warn` 只表示 SDK wiring 还没有真正接入。
- 没有证据入口的 OpenAI SDK 说明，不算完成。
