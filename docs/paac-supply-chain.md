# PAAC-141 Supply Chain Execution Form

更新时间：2026-06-28

## 用途

这是 `PAAC-141` 的现场执行页。
它只记录本地供应链控制的当前状态，不把本地 SBOM、audit probe 或 provenance 位点误写成外部平台已上线。

## 适用范围

- `/management/paac` 的供应链控制面。
- 本地依赖清单、SBOM fragment、audit probe、provenance 位点。

## 执行表

| 项目 | 状态 | 现场填写 | 证据 | 备注 |
|---|---|---|---|---|
| SBOM fragment | [x] | `已收口` | `/api/supply-chain/sbom` | `本地依赖片段可导出` |
| Audit probe | [x] | `已收口` | `pnpm audit --json` / `ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS` | `命令或阻塞路径可解释` |
| Provenance readiness | [x] | `已收口` | `docs/paac-control-evidence.md` / `docs/validation/` | `位点收口已明确` |
| Lockfile baseline | [x] | `已收口` | `pnpm-lock.yaml` | `依赖快照可复核` |
| Control surface | [x] | `已收口` | `/management/paac` | `控制面可复核` |

## 判定规则

- `pass` 只表示本地基线成立。
- `warn` 只表示缺 attestation、镜像、签名或外部平台证据。
- `fail` 表示命令、导出或路径本身不可用。

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Supply chain baseline` 面板。
3. 打开 [`/api/supply-chain/sbom`](/api/supply-chain/sbom) 检查 SBOM fragment。
4. 打开 [`/api/supply-chain/gate`](/api/supply-chain/gate) 读取 audit / provenance 状态。
5. 如果 provenance 仍未接上外部证据，保持 `warn`。

## 边界

| 维度 | 当前口径 |
|---|---|
| SBOM | 只代表本地依赖片段可导出。 |
| Audit | 只代表当前 registry / 镜像条件下可运行或可解释。 |
| Provenance | 只代表 attestation 位点已明确，未代表外部证据已接入。 |
| Lockfile | 只代表依赖快照可复核。 |

## 失败处理

- audit 失败，先区分命令失败、registry 缺口、镜像阻塞。
- provenance 失败，先区分缺 attestation、签名还是外部平台。
- SBOM 不可导出，先查本地 package / lockfile。

## 关联

- [`docs/paac-supply-chain-operator.md`](./paac-supply-chain-operator.md)
- [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md)
- [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md)
- [`docs/paac-supply-chain-provenance-slot-gate.md`](./paac-supply-chain-provenance-slot-gate.md)
- [`docs/paac-supply-chain-provenance-slot-evidence.md`](./paac-supply-chain-provenance-slot-evidence.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
