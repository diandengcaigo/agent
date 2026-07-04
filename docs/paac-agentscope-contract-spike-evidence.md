# PAAC-162 AgentScope Contract Spike Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-162` 的 AgentScope 合同验证证据单独收口，区分当前默认运行态和后续才会接入的 AgentScope 试点。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Default orchestrator | 当前仓库仍以内建 orchestrator 为默认 | `pass` |
| Runtime port | `PAAC-157` 已固定 runtime port boundary | `pass` |
| Adapter standardization | `PAAC-158` / `PAAC-159` 已固定 adapter contract | `pass` |
| Gateway boundary | `PAAC-160` 已固定 A2A gateway boundary | `pass` |
| Contract spike | AgentScope 合同边界已说明 | `pass` |
| AgentScope wiring | 具体 wiring / 试点还未接入 | `warn` |

## 可点击证据

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-a2a-runtime-gateway-gate.md`](./paac-a2a-runtime-gateway-gate.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 复核 runtime providers 与 acceptance / dossier 信号。
3. 打开 [`docs/paac-agentscope-contract-spike-gate.md`](./paac-agentscope-contract-spike-gate.md)。
4. 打开 [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Default orchestrator | `pass / fail` | `________________` |
| Runtime port | `pass / fail` | `________________` |
| Adapter standardization | `pass / fail` | `________________` |
| Gateway boundary | `pass / fail` | `________________` |
| Contract spike | `pass / fail` | `________________` |
| AgentScope wiring | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 AgentScope 已标准化到合同层。
- `warn` 只表示 AgentScope wiring 还没有真正接入。
- 没有证据入口的 AgentScope 说明，不算完成。
