# PAAC V6.0 Baseline Release Note Template

更新时间：2026-06-28

## 目标

把当前仓库的 PAAC V6.0 基线收束成一份正式 release note 模板，供发布前复核、签署和归档使用。

本文档不是“已经正式发布”的证明，而是发布说明、验收摘要、已知限制和回滚入口的统一模板。

## Release Metadata

| 输入 | 状态 | 说明 |
|---|---|---|
| Release name | `________________` | 例如 `PAAC V6.0 Baseline Release`。 |
| Release ID | `________________` | 例如 `PAAC-156`。 |
| Release type | `baseline / hotfix / staged / rollback` | 选一个。 |
| Owner | `________________` | 发布负责人。 |
| Approver | `________________` | 最终签署人。 |
| Target environment | `________________` | `local / staging / enterprise / production`。 |
| Build / commit | `________________` | 对应构建号或 commit。 |
| Release date | `________________` | 发布日期。 |
| Status | `draft / ready / approved / released` | 当前文档状态。 |

## Release Scope

### Included

- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md) 的当前差异总账。
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md) 的统一证据中枢。
- [`docs/runbooks/index.md`](./runbooks/index.md) 的核心 runbook 目录。
- [`docs/paac-support-pack.md`](./paac-support-pack.md) 的支持包基线。
- [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md) 的冻结规则。
- [`docs/runbooks/paac-e3-staging-acceptance.md`](./runbooks/paac-e3-staging-acceptance.md) 的 staging 验收模板。
- [`docs/runbooks/paac-e3-staging-checklist.md`](./runbooks/paac-e3-staging-checklist.md) 的检查清单模板。

### Excluded

- 不把未执行的 staging 结果写成已完成。
- 不把文档补齐误写成外部 release 已发生。
- 不把本地模板当作生产签署记录。

## Validation Summary

| Check | Result | Evidence |
|---|---|---|
| `PAAC-155` staging 检查清单可直接填写 | `pass` | `已收口` |
| `PAAC-151` runbook index 覆盖核心运维手册 | `pass` | `已收口` |
| `PAAC-149` 证据中枢能串起验收、支持和冻结 | `pass` | `已收口` |
| `PAAC-154` release gate 仍成立 | `pass` | `已收口` |
| 外部 staging 结果已归档 | `warn` | `未执行` |

## Release Notes

### What changed

- `________________`
- `________________`

### What was validated

- `________________`
- `________________`

### Known gaps

- `________________`
- `________________`

### Rollback / recovery

1. 回到 [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md) 约定的冻结状态。
2. 按 [`docs/runbooks/paac-release-gate.md`](./runbooks/paac-release-gate.md) 复核门禁。
3. 如需恢复，回写 [`docs/paac-control-evidence.md`](./paac-control-evidence.md) 的证据记录。

## Sign-off

| Role | Name | Date | Result |
|---|---|---|---|
| Release owner | `________________` | `________________` | `approved / rejected` |
| Ops reviewer | `________________` | `________________` | `approved / rejected` |
| QA / staging reviewer | `________________` | `________________` | `approved / rejected` |
| Final approver | `________________` | `________________` | `approved / rejected` |

## Post-release actions

- [x] 将最终结果归档到 [`docs/paac-control-evidence.md`](./paac-control-evidence.md)。
- [x] 如有变化，更新 [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md) 的状态。
- [x] 如有变化，更新 [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx) 的推进入口。
- [x] 如有变化，更新对应 runbook 的实际执行记录。

## 关联

- [`docs/paac-v6.0-baseline-release-record.md`](./paac-v6.0-baseline-release-record.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-gap-registry.md`](./paac-gap-registry.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/runbooks/index.md`](./runbooks/index.md)
