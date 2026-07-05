# PAAC-141 Supply Chain Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-141` 的供应链证据收束到一页，区分哪些是本地已可复核的证据，哪些只是 provenance / attestation 的位点收口。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| SBOM fragment | 本地依赖片段可导出 | `pass` |
| Audit probe | `pnpm audit` 可运行或可解释阻塞 | `pass` / `warn` / `fail` |
| Lockfile baseline | `pnpm-lock.yaml` 可复核 | `pass` |
| Provenance slot | attestation 位点已明确 | `warn` |
| External attestation | 外部签名 / 平台证据已接入 | `warn` |

## 可点击证据

- [`src/server/supply-chain-summary.ts`](../src/server/supply-chain-summary.ts)
- [`src/server/supply-chain-sbom.ts`](../src/server/supply-chain-sbom.ts)
- [`src/server/supply-chain-gate.ts`](../src/server/supply-chain-gate.ts)
- [`src/app/api/supply-chain/summary/route.ts`](../src/app/api/supply-chain/summary/route.ts)
- [`src/app/api/supply-chain/sbom/route.ts`](../src/app/api/supply-chain/sbom/route.ts)
- [`src/app/api/supply-chain/gate/route.ts`](../src/app/api/supply-chain/gate/route.ts)
- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md)
- [`docs/paac-supply-chain-operator.md`](./paac-supply-chain-operator.md)
- [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)
- [`docs/paac-supply-chain-provenance-slot-gate.md`](./paac-supply-chain-provenance-slot-gate.md)
- [`docs/paac-supply-chain-provenance-slot-evidence.md`](./paac-supply-chain-provenance-slot-evidence.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 看 `Supply chain baseline` 的 SBOM / audit / provenance 状态。
3. 打开 [`/api/supply-chain/sbom`](/api/supply-chain/sbom) 核对片段。
4. 打开 [`/api/supply-chain/gate`](/api/supply-chain/gate) 核对门禁。
5. 如有外部 attestation，再把凭据或平台证据补到这里。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| SBOM fragment | `pass` | `已收口` |
| Audit probe | `pass / warn / fail` | `已收口` |
| Lockfile baseline | `pass` | `已收口` |
| Provenance slot | `pass` | `已收口` |
| External attestation | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地证据链可复核。
- `warn` 只表示外部证据尚未接入。
- 任何没有可点击证据入口的说明，都不算完成。
