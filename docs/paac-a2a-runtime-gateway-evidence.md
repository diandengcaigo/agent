# PAAC-160 A2A Runtime Gateway Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-160` 的 A2A gateway 证据单独收口，区分当前已存在的内部运行态和后续才会接入的外部 agent gateway。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Default orchestrator | 当前仓库仍以内建 orchestrator 为默认 | `pass` |
| Runtime port | `PAAC-157` 已固定 runtime port boundary | `pass` |
| Adapter standardization | `PAAC-158` / `PAAC-159` 已固定 adapter contract | `pass` |
| A2A gateway contract | A2A gateway 标准化边界已说明 | `pass` |
| A2A gateway wiring | 具体 wiring / gateway 还未接入 | `warn` |

## 可点击证据

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`docs/paac-a2a-runtime-gateway-operator.md`](./paac-a2a-runtime-gateway-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 复核 runtime providers 与 acceptance / dossier 信号。
3. 打开 [`docs/paac-a2a-runtime-gateway-gate.md`](./paac-a2a-runtime-gateway-gate.md)。
4. 打开 [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Default orchestrator | `pass / fail` | `________________` |
| Runtime port | `pass / fail` | `________________` |
| Adapter standardization | `pass / fail` | `________________` |
| A2A gateway contract | `pass / fail` | `________________` |
| A2A gateway wiring | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 A2A gateway 已标准化到契约层。
- `warn` 只表示 gateway wiring 还没有真正接入。
- 没有证据入口的 A2A 说明，不算完成。
