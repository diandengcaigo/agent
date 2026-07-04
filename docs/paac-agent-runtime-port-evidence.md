# PAAC-157 Agent Runtime Port Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-157` 的 runtime port 证据单独收口，区分当前已经存在的 runtime catalog 和后续才会接入的 adapter / gateway。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Runtime catalog | catalog 可以查询 | `pass` |
| Management surface | `/management/paac` 可见 runtime providers | `pass` |
| Acceptance hook | enterprise acceptance 包含 runtime catalog | `pass` |
| Dossier hook | delivery dossier 包含 runtime catalog | `pass` |
| Adapter expansion | LangGraph / OpenAI / A2A 等扩展 | `warn` |

## 可点击证据

- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/server/runtime-provider-catalog.test.ts`](../src/server/runtime-provider-catalog.test.ts)
- [`src/app/api/runtime/providers/route.ts`](../src/app/api/runtime/providers/route.ts)
- [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts)
- [`src/server/paac-delivery-dossier.ts`](../src/server/paac-delivery-dossier.ts)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)
- [`docs/paac-agent-runtime-port-operator.md`](./paac-agent-runtime-port-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 复核 runtime providers 与接受/交付卡片。
3. 打开 [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)。
4. 打开 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 继续看 `157..166` 的目录。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Runtime catalog | `pass / fail` | `________________` |
| Management surface | `pass / fail` | `________________` |
| Acceptance hook | `pass / fail` | `________________` |
| Dossier hook | `pass / fail` | `________________` |
| Adapter expansion | `warn / pass` | `________________` |

## 结论口径

- `pass` 只表示 runtime port 已有可复核入口。
- `warn` 只表示 adapter 还没有逐项接入。
- 没有证据入口的 runtime 说明，不算完成。
