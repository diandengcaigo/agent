# PAAC-141 Supply Chain Provenance Slot Boundary

更新时间：2026-06-28

## 目的

把 `PAAC-141` 的 provenance 位点边界单独固定下来，明确当前仓库已经知道 attestation 要挂在哪里，但外部签名 / 平台证据还没有接入。

## 当前现实

- 本地 SBOM fragment 已经可导出。
- `pnpm audit` 已经有可解释的门禁路径。
- provenance 仍然停留在位点收口状态。

## 决策

1. provenance slot 只负责定义 attestation 的接入位置，不伪装成外部证据已上线。
2. 任何 future attestation 都必须保留现有 SBOM / audit / lockfile / control surface 路径。
3. 当前仓库只承诺把 provenance 位点、输入和复核口径写清楚。

## 位点范围

- provenance slot 以 `/api/supply-chain/gate` 的 readiness 口径为准。
- provenance slot 以 `docs/paac-supply-chain-gate.md` 的 `warn` 语义为准。
- provenance slot 以 `docs/paac-control-evidence.md` 的证据中枢为准。

## 不做的事情

- 不把 provenance slot 伪装成 external attestation。
- 不把位点定义写成平台已上线。
- 不绕过现有 SBOM / audit / lockfile 复核链路。

## 推荐顺序

1. 保留本地 SBOM / audit / lockfile 基线。
2. 固定 provenance slot。
3. 再接外部 attestation / signing / provenance 平台。

## 关联

- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md)
- [`docs/paac-supply-chain-evidence.md`](./paac-supply-chain-evidence.md)
- [`src/server/supply-chain-gate.ts`](../src/server/supply-chain-gate.ts)
- [`src/server/supply-chain-summary.ts`](../src/server/supply-chain-summary.ts)
- [`src/server/supply-chain-provenance-slot.ts`](../src/server/supply-chain-provenance-slot.ts)
- [`src/app/api/supply-chain/provenance-slot/route.ts`](../src/app/api/supply-chain/provenance-slot/route.ts)
