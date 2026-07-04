# PAAC-158 LangGraph Adapter Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-158` 的 LangGraph 标准化证据单独收口，区分当前已存在的 orchestrator 现状和后续才会接入的 workflow / DAG runtime。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Default orchestrator | 当前仓库仍以内建 orchestrator 为默认 | `pass` |
| Stream contract | StreamEvent / MessagePart 契约仍然有效 | `pass` |
| Runtime port | `PAAC-157` 已固定 runtime port boundary | `pass` |
| LangGraph contract | LangGraph 标准化边界已说明 | `pass` |
| LangGraph wiring | 具体 wiring / adapter 还未接入 | `warn` |

## 可点击证据

- [`specs/17-orchestrator-plan-review.md`](../specs/17-orchestrator-plan-review.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-langgraph-adapter-operator.md`](./paac-langgraph-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/server/langgraph-adapter.ts`](../src/server/langgraph-adapter.ts)
- [`src/app/api/paac/langgraph-adapter/route.ts`](../src/app/api/paac/langgraph-adapter/route.ts)
- [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 复核 runtime providers 与 acceptance / dossier 信号。
3. 打开 [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)。
4. 打开 [`specs/17-orchestrator-plan-review.md`](../specs/17-orchestrator-plan-review.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Default orchestrator | `pass / fail` | `________________` |
| Stream contract | `pass / fail` | `________________` |
| Runtime port | `pass / fail` | `________________` |
| LangGraph contract | `pass / fail` | `________________` |
| LangGraph wiring | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 LangGraph 已标准化到契约层。
- `warn` 只表示 adapter wiring 还没有真正接入。
- 没有证据入口的 LangGraph 说明，不算完成。
