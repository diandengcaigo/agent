# PAAC-141 Supply Chain Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-141` 收成一张现场操作手册。
这页只处理三件事：

1. 怎么确认本地 SBOM、audit 和 provenance 位点都能复核。
2. 怎么把外部 attestation 和本地位点严格分开。
3. 什么时候该把 `warn` 升级成真实外部证据。

## 当前实现

- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md)
- [`docs/paac-supply-chain-evidence.md`](./paac-supply-chain-evidence.md)
- [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)
- [`docs/paac-supply-chain-provenance-slot-gate.md`](./paac-supply-chain-provenance-slot-gate.md)
- [`docs/paac-supply-chain-provenance-slot-evidence.md`](./paac-supply-chain-provenance-slot-evidence.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Supply chain baseline` 面板里的 SBOM、audit 和 provenance 状态。
3. 打开 [`/api/supply-chain/sbom`](/api/supply-chain/sbom) 复核本地依赖片段。
4. 打开 [`/api/supply-chain/gate`](/api/supply-chain/gate) 复核 audit / provenance 门禁。
5. 对照 [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md) 判断外部证据是否真的已接入。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| SBOM fragment | `已收口` | `/api/supply-chain/sbom` | 本地依赖片段可导出 |
| Audit probe | `已收口` | `pnpm audit --json` | 可运行或能解释阻塞 |
| Lockfile baseline | `已收口` | `pnpm-lock.yaml` | 依赖快照可复核 |
| Provenance slot | `已收口` | `docs/paac-supply-chain-provenance-slot.md` | 只代表位点收口 |
| External attestation | `未接入` | 外部平台 / 签名 | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地证据链可复核。
- `warn` 只表示外部证据尚未接入。
- `fail` 表示 SBOM、audit、lockfile 或 provenance 位点有一项不可复核。

## 失败处理

- SBOM 不可导出，先查本地 package / lockfile。
- audit 失败，先区分命令失败、registry 缺口、镜像阻塞。
- provenance 失败，先区分缺 attestation、签名还是外部平台。

## 不做的事

- 不把本地 SBOM 误写成完整供应链证明。
- 不把 provenance 位点误写成外部 attestation 已上线。
- 不把 `warn` 误写成平台证据完成。

## 验收模板

- [ ] `/management/paac` 可直接看到供应链控制面。
- [x] `/api/supply-chain/sbom` 可返回 SBOM fragment。
- [x] `/api/supply-chain/gate` 可返回门禁 JSON。
- [x] `docs/paac-supply-chain-provenance-slot.md` 已把外部证据与本地位点分开。
- [x] `warn` 和 `pass` 的语义没有混淆。

## 关联

- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md)
- [`docs/paac-supply-chain-evidence.md`](./paac-supply-chain-evidence.md)
- [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
