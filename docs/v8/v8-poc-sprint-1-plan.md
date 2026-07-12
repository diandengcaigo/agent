# V8 POC Sprint 1 Plan

## Purpose

Integrate the Sprint 0 wins into a unified runtime spine.

## Execution tasks

| Task | What it proves | Output |
|---|---|---|
| Identity and permissions | 统一身份、权限和审计可以挂到同一条 spine。 | 可验证的身份和权限流。 |
| Event and trace | 事件、Trace 和 Cost 能串联到同一运行记录。 | 可回放的运行事件链。 |
| Memory and lineage | 记忆版本、血缘和删除可以一起管理。 | 可审计的记忆记录。 |
| Compliance packaging | 策略、审计和供应链能封装成客户材料。 | 可交付的证据包。 |
| V7 to V8 migration shape | 迁移与回滚路径可以被写清并演示。 | 可重复的迁移演练。 |

## Scope

- Identity and permissions
- Event and trace
- Memory and lineage
- Compliance packaging
- V7 to V8 migration shape

## Acceptance criteria

- 身份、权限、事件、Trace、Cost 和审计 spine 全部接通。
- V7→V8 的迁移与回滚路径必须可演示。
- Sprint 0 通过项必须有保留、延期或淘汰结论。
- 架构必须在 Sprint 1 结束时冻结，才能进入 alpha.1。

## Decision rule

- Sprint 1 only begins after Sprint 0 evidence is sealed.
- The outcome must be architecture freeze or explicit deferral.
- No new product surface should bypass the shared spine.

## Related docs

- [`docs/v8/v8-poc-sprint-0-plan.md`](./v8-poc-sprint-0-plan.md)
- [`docs/v8/v8-release-manifest.md`](./v8-release-manifest.md)
