# PAAC-157 Agent Runtime Port Gate

更新时间：2026-06-28

## 目的

把 `PAAC-157` 收成一张门禁页，明确 runtime port boundary 现在已经可复核什么，以及后续 adapter 什么时候才能继续往前推。

## 当前状态

- runtime provider catalog 已存在。
- 管理面已展示 runtime provider 目录。
- 企业验收与交付 dossier 已把 runtime catalog 作为检查信号。
- 具体 adapter 还未进入逐项实现阶段。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Runtime provider catalog | `runtime-provider-catalog.ts` 可查询 | `pass` |
| Management surface | `/management/paac` 可看到 runtime providers | `pass` |
| Enterprise acceptance hook | 验收逻辑包含 runtime catalog 信号 | `pass` |
| Delivery dossier hook | 交付 dossier 包含 runtime catalog 信号 | `pass` |
| Adapter expansion | LangGraph / OpenAI / A2A 等扩展已单独接入 | `warn` |

## 执行顺序

1. 打开 [`/management/paac`](/management/paac) 复核 runtime providers。
2. 查看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)。
3. 查看 [`docs/paac-agent-runtime-port-evidence.md`](./paac-agent-runtime-port-evidence.md)。
4. 需要做新的 runtime adapter 时，先沿这个 gate 再往下拆。

## 记录规则

- `pass` 只表示 runtime port boundary 已可复核。
- `warn` 只表示具体 adapter 尚未单独落地。
- 任何 runtime 适配器如果会改核心域，先停下来重新拆边界。

## 验收模板

- [x] `docs/paac-agent-runtime-port.md` 已说明边界和非目标。
- [x] `docs/paac-agent-runtime-port-gate.md` 可作为操作手册。
- [x] `docs/paac-agent-runtime-port-operator.md` 已把现场执行表补齐。
- [x] `docs/paac-agent-runtime-port-evidence.md` 已挂好证据入口。
- [x] `/management/paac` 可直接看到 runtime provider catalog。

## 关联

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-agent-runtime-port-operator.md`](./paac-agent-runtime-port-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
