# PAAC-166 Runtime Benchmark 与最终 BOM Gate

更新时间：2026-06-28

## 目的

把 `PAAC-166` 收成一张门禁页，明确 benchmark 和 final BOM 现在已经复核了什么，以及哪些条件下才算真的可以进入收口。

## 当前状态

- runtime provider catalog 已存在。
- `PAAC-157..165` 已经全部有各自的 boundary / gate / evidence。
- benchmark 与 final BOM 还没有单独收口页。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Runtime catalog | runtime provider catalog 可查询 | `pass` |
| Contract coverage | `PAAC-157..165` 都已收成三件套 | `pass` |
| Benchmark boundary | benchmark 边界已说明 | `pass` |
| Final BOM boundary | final BOM 边界已说明 | `pass` |
| Benchmark wiring | 具体 benchmark 跑分 wiring 已接入 | `warn` |

## 执行顺序

1. 查看 [`docs/paac-runtime-benchmark-final-bom.md`](./paac-runtime-benchmark-final-bom.md)。
2. 查看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)。
3. 查看 [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md)。
4. 如果要做试点，再单独把 benchmark / BOM 输出拆成实现 PR。

## 记录规则

- `pass` 只表示 benchmark / BOM 边界已明确。
- `warn` 只表示 benchmark wiring 仍未接入。
- 任何没有 runtime catalog 或 contract coverage 的 BOM，都不算最终 BOM。

## 验收模板

- [x] `docs/paac-runtime-benchmark-final-bom.md` 已说明边界和非目标。
- [x] `docs/paac-runtime-benchmark-final-bom-gate.md` 可作为操作手册。
- [x] `docs/paac-runtime-benchmark-final-bom-operator.md` 已把现场执行表补齐。
- [x] `docs/paac-runtime-benchmark-final-bom-evidence.md` 已挂好证据入口。
- [x] final BOM 仅记录已收口 runtime 目录。

## 关联

- [`docs/paac-runtime-benchmark-final-bom.md`](./paac-runtime-benchmark-final-bom.md)
- [`docs/paac-runtime-benchmark-final-bom-operator.md`](./paac-runtime-benchmark-final-bom-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md)
- [`docs/paac-llamaindex-retrieval-adapter-gate.md`](./paac-llamaindex-retrieval-adapter-gate.md)
