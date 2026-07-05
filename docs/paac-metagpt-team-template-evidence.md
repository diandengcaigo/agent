# PAAC-163 MetaGPT Team Template Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-163` 的 MetaGPT 团队模板证据单独收口，区分当前默认运行态和后续才会接入的 MetaGPT 试点。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Default orchestrator | 当前仓库仍以内建 orchestrator 为默认 | `pass` |
| Runtime port | `PAAC-157` 已固定 runtime port boundary | `pass` |
| Adapter standardization | `PAAC-158` / `PAAC-159` 已固定 adapter contract | `pass` |
| Gateway boundary | `PAAC-160` 已固定 A2A gateway boundary | `pass` |
| Contract spike | `PAAC-162` 已固定 AgentScope contract boundary | `pass` |
| MetaGPT team template | MetaGPT 团队模板边界已说明 | `pass` |
| MetaGPT wiring | 具体 wiring / 试点还未接入 | `warn` |

## 可点击证据

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md)
- [`docs/paac-metagpt-team-template-operator.md`](./paac-metagpt-team-template-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 复核 runtime providers 与 acceptance / dossier 信号。
3. 打开 [`docs/paac-metagpt-team-template-gate.md`](./paac-metagpt-team-template-gate.md)。
4. 打开 [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Default orchestrator | `pass / fail` | `________________` |
| Runtime port | `pass / fail` | `________________` |
| Adapter standardization | `pass / fail` | `________________` |
| Gateway boundary | `pass / fail` | `________________` |
| Contract spike | `pass / fail` | `________________` |
| MetaGPT wiring | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 MetaGPT 已标准化到模板层。
- `warn` 只表示 MetaGPT wiring 还没有真正接入。
- 没有证据入口的 MetaGPT 说明，不算完成。
