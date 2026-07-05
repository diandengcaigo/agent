# PAAC Supply Chain Gate

更新时间：2026-06-28

## 目的

把 PAAC 的供应链控制收束成一张门禁页。
它回答的是“本地供应链证据现在能否被复核”，不是“外部 attestation / 签名平台是否已经上线”。

## 当前状态

- 本地 SBOM fragment 已可导出。
- `pnpm audit` 可运行或能明确说明镜像 / registry 阻塞。
- provenance 仍然是位点收口状态，外部证据未接入。
- lockfile baseline 已存在。
- [`docs/paac-supply-chain.md`](./paac-supply-chain.md) 已作为执行表。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| SBOM fragment | 本地依赖清单可导出 | `pass` |
| Audit probe | `pnpm audit` 可跑通或明确给出阻塞原因 | `pass` / `warn` / `fail` |
| Provenance readiness | attestation 位点已明确 | `warn` |
| Lockfile baseline | `pnpm-lock.yaml` 存在 | `pass` |

## 执行顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 读取 `Supply chain baseline` 的 SBOM、audit 和 provenance 状态。
3. 查看 [`docs/paac-supply-chain-operator.md`](./paac-supply-chain-operator.md) 的现场执行表。
4. 打开 [`/docs/paac-supply-chain.md`](./paac-supply-chain.md) 对照执行表。
5. 打开 [`/api/supply-chain/gate`](/api/supply-chain/gate) 复核门禁 JSON。
6. 如果 audit 被 registry / 镜像阻塞，记录为 blocker。
7. 如果 provenance 还没外部证据，继续保留 `warn`。

## 记录规则

- `auditReady=false` 时写明是命令失败还是 registry / 镜像缺口。
- `provenanceReady=false` 时写明缺的是 attestation、签名还是外部平台。
- `SBOM` 只代表本地依赖片段已准备好，不等于完整供应链证明。

## 验收模板

- [x] `/api/supply-chain/summary` 可返回摘要。
- [x] `/api/supply-chain/sbom` 可返回 SBOM fragment。
- [x] `/api/supply-chain/gate` 可返回门禁 JSON。
- [x] `/management/paac` 可直接看到 audit / provenance 状态。
- [x] `audit` 与 `provenance` 的缺口有明确文字说明。

## 关联

- [`docs/paac-supply-chain-operator.md`](./paac-supply-chain-operator.md)
- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)
- [`docs/paac-supply-chain-provenance-slot-gate.md`](./paac-supply-chain-provenance-slot-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
