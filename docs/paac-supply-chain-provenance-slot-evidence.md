# PAAC-141 Supply Chain Provenance Slot Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-141` 的 provenance slot 证据单独收口，明确它仍然是位点收口，不是外部 attestation 已上线。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| SBOM fragment | 本地依赖片段可导出 | `pass` |
| Audit probe | `pnpm audit` 可运行或可解释阻塞 | `pass` / `warn` / `fail` |
| Provenance slot | attestation 位点已说明 | `pass` |
| External attestation | 外部签名 / 平台证据已接入 | `warn` |

## 可点击证据

- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md)
- [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)
- [`docs/paac-supply-chain-provenance-slot-gate.md`](./paac-supply-chain-provenance-slot-gate.md)
- [`src/server/supply-chain-provenance-slot.ts`](../src/server/supply-chain-provenance-slot.ts)
- [`src/app/api/supply-chain/provenance-slot/route.ts`](../src/app/api/supply-chain/provenance-slot/route.ts)
- [`src/server/supply-chain-summary.ts`](../src/server/supply-chain-summary.ts)
- [`src/server/supply-chain-sbom.ts`](../src/server/supply-chain-sbom.ts)
- [`src/server/supply-chain-gate.ts`](../src/server/supply-chain-gate.ts)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 看 `Supply chain baseline` 的 SBOM / audit / provenance 状态。
3. 打开 [`docs/paac-supply-chain-provenance-slot-gate.md`](./paac-supply-chain-provenance-slot-gate.md)。
4. 打开 [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| SBOM fragment | `pass` | `已收口` |
| Audit probe | `pass / warn / fail` | `已收口` |
| Provenance slot | `pass` | `已收口` |
| External attestation | `warn` | `未接入` |

## 结论口径

- `pass` 只表示 provenance 位点已明确。
- `warn` 只表示外部证据尚未接入。
- 没有可点击证据入口的 provenance 说明，不算完成。
