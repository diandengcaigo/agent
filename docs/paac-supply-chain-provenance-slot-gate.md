# PAAC-141 Supply Chain Provenance Slot Gate

更新时间：2026-06-28

## 目的

把 `PAAC-141` 的 provenance slot 收成一张门禁页，明确现在复核的是位点是否已说明，而不是外部 attestation 是否已上线。

## 当前状态

- SBOM fragment 已可导出。
- audit probe 已有可解释门禁。
- provenance 仍然只是 slot / 位置，不是外部证据。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| SBOM fragment | 本地依赖片段可导出 | `pass` |
| Audit probe | `pnpm audit` 可运行或明确阻塞 | `pass` / `warn` / `fail` |
| Provenance slot | attestation 位点已说明 | `pass` |
| External attestation | 外部签名 / 平台证据已接入 | `warn` |

## 执行顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 读取 `Supply chain baseline` 的 SBOM / audit / provenance 状态。
3. 打开 [`docs/paac-supply-chain-provenance-slot-evidence.md`](./paac-supply-chain-provenance-slot-evidence.md)。
4. 如果要接外部 attestation，再把具体平台单独拆进后续 PR。

## 记录规则

- `pass` 只表示 provenance 位点已明确。
- `warn` 只表示外部 attestation 还没接上。
- 任何没挂在位点上的 provenance 说明，都不算完成。

## 验收模板

- [x] `docs/paac-supply-chain-provenance-slot.md` 已说明边界和非目标。
- [x] `docs/paac-supply-chain-provenance-slot-gate.md` 可作为操作手册。
- [x] `docs/paac-supply-chain-provenance-slot-evidence.md` 已挂好证据入口。
- [x] provenance slot 不被误写成 external attestation。

## 关联

- [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)
- [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
