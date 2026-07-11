# V8 POC Sprint 0 Plan

## Purpose

Validate the highest-risk V8 hypotheses before any architecture freeze.

## Execution tasks

| Task | What it proves | Output |
|---|---|---|
| Workforce catalog | Agent 目录、所有权、技能和信任能被统一浏览和筛选。 | 可运行目录页和样例数据。 |
| Goal-to-portfolio orchestration | Goal → Program → Project → Task Graph 能保留层级和审批。 | 可演示的任务图和依赖关系。 |
| Controlled self-improvement | Trace / Eval → Proposal → Approval → Canary 能闭环。 | 一条受控改进回路。 |
| Organizational memory | 版本、血缘、保留和删除能被记录和回放。 | 可查询的记忆样例。 |
| Digital twin simulation | 容量和失败模拟能返回可解释结果。 | 一组可复现的仿真结果。 |
| Continuous compliance packaging | 策略、审计和供应链证据能自动拼包。 | 可导出的合规证据包。 |

## Scope

- Workforce catalog
- Goal-to-portfolio orchestration
- Controlled self-improvement
- Organizational memory
- Digital twin simulation
- Continuous compliance packaging

## Acceptance criteria

- 每个任务都有 pass / fail / defer 结论。
- 至少 4/6 任务通过，才能进入 Sprint 1。
- 未通过任务必须给出 kill 或 defer 原因。
- 结果必须同步写入 release manifest 和 release record。

## Decision rule

- Each POC must end in keep / kill / defer.
- At least four POCs must pass before Sprint 1 can begin.
- Every result must be written into the release manifest and release record.

## Related docs

- [`docs/v8/v8-poc-backlog.md`](./v8-poc-backlog.md)
- [`docs/v8/v8-evidence-gate.md`](./v8-evidence-gate.md)
