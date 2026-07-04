# ADR-366: Component Freeze and Exit Documentation Standard

更新时间：2026-06-29

## Context

PAAC 的冻结基线已经要求后续变更只走正式 PR / ADR / Evidence 流程，但当前仓库里新增的 P0 控制点还缺一份统一的退出与回滚记录标准。

## Decision

- 新增或强化的 P0 控制点必须同时具备 owner、替代品、迁移路径和回滚证据。
- 这些信息由一份集中式 exit doc 收口，并在 freeze baseline 中显式引用。
- exit doc 只记录可验证的当前实现边界，不把未来路线写成已完成。

## Consequences

- 冻结后新增 P0 能力的责任边界更清晰。
- 组件迁移或替代时不需要重新翻旧聊天记录找决策依据。
- 组件退出/回滚可以直接沿证据入口检查。

## Alternatives

- 继续只靠 control evidence 和 diff ledger 记录，不单独写 ADR。
- 把 owner / rollback 说明分散到每个组件的实现文档里。

## Rollout

1. 先在 [`docs/paac-component-exit-docs.md`](./paac-component-exit-docs.md) 收口新 P0 控制点。
2. 再在 freeze baseline 中引用该 exit doc。
3. 后续若引入新的 P0 控制点，先补 exit doc，再补实现。

## Exit Criteria

- `docs/paac-freeze-baseline.md` 显式引用该 ADR 和 exit doc。
- `/management/paac` 能直接跳到该 ADR。
- `docs/paac-control-evidence.md` 收录该 ADR 作为退出证据入口。

## Related

- [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md)
- [`docs/paac-component-exit-docs.md`](./paac-component-exit-docs.md)
- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
