# PAAC Freeze Baseline

更新时间：2026-06-28

## 目标

把 V6.1 作为冻结基线，后续变更只走正式的 PR / ADR / Evidence 流程。

## 冻结规则

- PAAC 核心域的变更优先级高于 runtime 扩展。
- 交付、支持、恢复和安全基线必须先有证据，再做宣布。
- 新 runtime 只能通过 catalog 和 benchmark 进入主线。
- 冻结后不再继续扩写架构文档替代代码实现。

## 验收标准

- support pack、runtime extension PR、compliance baseline、vertical slice 都有可检查入口。
- gap registry 的剩余项都能映射到明确的后续 PR。

## ADR / Exit Docs

- [`docs/paac-component-freeze-adr.md`](./paac-component-freeze-adr.md) 记录组件冻结和退出资料标准，作为本轮 P0 收口的 ADR 依据。
- [`docs/paac-component-exit-docs.md`](./paac-component-exit-docs.md) 收口本轮新增 P0 控制点的 owner、替代品、迁移路径和回滚证据。
- [`docs/paac-supply-chain.md`](./paac-supply-chain.md) 保留本地 SBOM / audit / provenance 边界，不把本地控制面误写成外部平台已上线。
