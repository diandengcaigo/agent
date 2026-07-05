# PAAC-166 Runtime Benchmark 与最终 BOM Boundary

更新时间：2026-06-28

## 目的

把 runtime benchmark 和最终 BOM 的边界固定下来，明确它只负责把 `PAAC-157..165` 的 runtime 主线收口成可复核目录，不继续扩成新的 runtime 体系。

## 当前现实

- 当前仓库已经有 runtime provider catalog。
- `PAAC-157..165` 已经分别收束到 boundary / gate / evidence 三件套。
- 目前还没有把 benchmark 与最终 BOM 作为单独收口页统一对外展示。

## 决策

1. benchmark 只负责对现有 runtime / adapter / gateway / template / retrieval 目录做比较和复核。
2. 最终 BOM 只记录当前仓库认可的 runtime 扩展目录，不把未验证实现写成默认能力。
3. benchmark 和 BOM 都必须继续保留现有 StreamEvent、workspace sandbox、tool approval 和审计路径的前提。

## 收口范围

- benchmark 记录不同 runtime 目录的契约、覆盖面和已知限制。
- BOM 记录最终认可的 runtime 目录、入口和状态。
- 任何超出目录范围的能力都要回到独立 PR / gate / evidence。

## 不做的事情

- 不把 benchmark 当成生产压测的替身。
- 不把 BOM 当成“已经全部接入”的虚假清单。
- 不把最终收口写成新的默认 runtime 迁移计划。

## 推荐顺序

1. 保留 runtime provider catalog。
2. 复核 `PAAC-157..165` 的边界与证据。
3. 再补 [`docs/paac-runtime-benchmark-final-bom-operator.md`](./paac-runtime-benchmark-final-bom-operator.md)，把现场操作手册收口。
4. 统一写出 benchmark 和 final BOM。
5. 再考虑是否把 benchmark 结果回写到后续 freeze baseline。

## 关联

- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-runtime-benchmark-final-bom-operator.md`](./paac-runtime-benchmark-final-bom-operator.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md)
