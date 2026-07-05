# PAAC-166 Runtime Benchmark 与最终 BOM Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-166` 的 benchmark / final BOM 证据单独收口，区分当前已存在的 runtime catalog 和后续才会接入的 benchmark 输出。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Runtime catalog | runtime provider catalog 可查询 | `pass` |
| Contract coverage | `PAAC-157..165` 已全部收口 | `pass` |
| Benchmark boundary | benchmark 边界已说明 | `pass` |
| Final BOM boundary | final BOM 边界已说明 | `pass` |
| Benchmark wiring | 具体 benchmark / BOM 输出还未接入 | `warn` |

## 可点击证据

- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-crewai-contract-spike.md`](./paac-crewai-contract-spike.md)
- [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md)
- [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md)
- [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md)
- [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md)
- [`docs/paac-runtime-benchmark-final-bom-operator.md`](./paac-runtime-benchmark-final-bom-operator.md)
- [`src/server/runtime-benchmark-final-bom.ts`](../src/server/runtime-benchmark-final-bom.ts)
- [`src/app/api/paac/runtime-benchmark-final-bom/route.ts`](../src/app/api/paac/runtime-benchmark-final-bom/route.ts)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 复核 runtime providers 与 acceptance / dossier 信号。
3. 打开 [`docs/paac-runtime-benchmark-final-bom-gate.md`](./paac-runtime-benchmark-final-bom-gate.md)。
4. 打开 [`docs/paac-runtime-benchmark-final-bom.md`](./paac-runtime-benchmark-final-bom.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Runtime catalog | `pass / fail` | `________________` |
| Contract coverage | `pass / fail` | `________________` |
| Benchmark boundary | `pass / fail` | `________________` |
| Final BOM boundary | `pass / fail` | `________________` |
| Benchmark wiring | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 benchmark / final BOM 已标准化到收口层。
- `warn` 只表示 benchmark wiring 还没有真正接入。
- 没有证据入口的 benchmark / BOM 说明，不算完成。
