# PAAC Gap Registry

更新时间：2026-06-28

> 这是 PAAC V6.0 / V6.1 基线与当前 AgentHub 仓库之间的执行登记册。
>
> 控制台见 `src/app/management/paac/page.tsx`。
> 任务总计划见 `docs/superpowers/plans/2026-06-28-paac-v6x-gap-plan.md`。
> V1.7 对照实施计划见 `docs/superpowers/plans/2026-06-29-paac-v17-gap-plan.md`。

## 使用方式

1. 先看 `PAAC-GAP-001..011` 的状态和依赖。
2. 再看“当前执行顺序”，不要跳号推进。
3. 如果某条已经完成，先去对应专题文档找证据，不要在登记册里重复写实现细节。
4. 如果要开新工作，只能挂到 gap registry、runtime PR 目录，或者它们明确指向的专题文档。

## 速览

- `状态` 的定义：
  - `open` = 尚未开始
  - `in_progress` = 已开始但未完成
  - `blocked` = 依赖未满足
  - `done` = 已完成并有验证记录
- `优先级`：
  - `P0` = 本阶段必须先锁定
  - `P1` = 企业交付闭环
- `P2` = 运行态和安全底座
  - `P3` = runtime 扩展和最终冻结

## 主入口

| 动作 | 入口 | 说明 |
|---|---|---|
| 控制台 | [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx) | 统一入口和操作顺序 |
| 主控制台 | [`/management/paac`](/management/paac) | 运行验收、dossier、看当前项目 |
| 差异总账 | [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md) | 看 `PAAC-115..166` 的开放项 |
| 边界锁定 | [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md) | 看当前承诺与不承诺 |
| 责任域 | [`docs/paac-raci.md`](./paac-raci.md) | 看 Ownership / RACI |

## 专题保留

这些内容不再在登记册里展开，只保留引用：

- [`docs/paac-001-project-domain.md`](./paac-001-project-domain.md)
- [`docs/paac-002-004-task-event-approval.md`](./paac-002-004-task-event-approval.md)
- [`docs/paac-vertical-slice-01.md`](./paac-vertical-slice-01.md)
- [`docs/paac-support-pack.md`](./paac-support-pack.md)
- [`docs/paac-compliance-baseline.md`](./paac-compliance-baseline.md)
- [`docs/paac-supply-chain.md`](./paac-supply-chain.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md)

## 任务登记

| ID | 任务 | 优先级 | 依赖 | 状态 | 下一步 |
|---|---|---|---|---|---|
| PAAC-GAP-001 | 差异总账 | P0 | 无 | done | `docs/paac-diff-ledger.md` |
| PAAC-GAP-002 | 完成定义与边界锁定 | P0 | PAAC-GAP-001 | done | `docs/paac-boundary-lock.md` |
| PAAC-GAP-003 | RACI / CODEOWNERS / 责任域 | P0 | PAAC-GAP-002 | done | 形成责任域映射和代码所有权草案 |
| PAAC-GAP-004 | Enterprise Acceptance Automation | P1 | PAAC-GAP-002, PAAC-GAP-003 | done | 设计 Acceptance Runner 与 Evidence Bundle |
| PAAC-GAP-005 | 第一条 Enterprise Vertical Slice | P1 | PAAC-GAP-002, PAAC-GAP-003, PAAC-GAP-004 | done | `src/server/paac-delivery-dossier.ts` + `docs/paac-vertical-slice-01.md` |
| PAAC-GAP-006 | 迁移 / 备份 / 恢复 / 升级验收 | P1 | PAAC-GAP-002, PAAC-GAP-004 | done | `src/app/api/paac/backup/*` + `src/app/api/paac/restore/*` |
| PAAC-GAP-007 | Customer Handover / Support Pack | P1 | PAAC-GAP-004, PAAC-GAP-006 | done | `docs/paac-support-pack.md` + `/management` delivery dossier |
| PAAC-GAP-008 | runtime/provider catalog | P2 | PAAC-GAP-004, PAAC-GAP-005 | done | `src/server/runtime-provider-catalog.ts` + `/api/runtime/providers` |
| PAAC-GAP-009 | 安全 / 隔离 / 可观测性 / 供应链 | P2 | PAAC-GAP-004, PAAC-GAP-005, PAAC-GAP-006 | done | `docs/paac-compliance-baseline.md` + `docs/paac-supply-chain.md` |
| PAAC-GAP-010 | PAAC-157..166 runtime 扩展 PR | P3 | PAAC-GAP-008, PAAC-GAP-009 | done | `docs/paac-runtime-extension-prs.md` |
| PAAC-GAP-011 | V6.1 冻结与收口 | P3 | PAAC-GAP-007, PAAC-GAP-008, PAAC-GAP-009, PAAC-GAP-010 | done | `docs/paac-freeze-baseline.md` |

## 当前执行顺序

1. `PAAC-GAP-001`
2. `PAAC-GAP-002`
3. `PAAC-GAP-003`
4. `PAAC-GAP-004`
5. `PAAC-GAP-005`
6. `PAAC-GAP-006`
7. `PAAC-GAP-007`
8. `PAAC-GAP-008`
9. `PAAC-GAP-009`
10. `PAAC-GAP-010`
11. `PAAC-GAP-011`

## 完成标准

这条线的最终完成标准不是“文档写完”，而是：

- 所有 GAP 条目都有状态和验证记录。
- Enterprise Acceptance 能自动跑通。
- 第一条 Vertical Slice 能在真实环境重放。
- 备份、恢复、升级和交付包可以按文档执行。
- runtime/provider 扩展和冻结规则都进入正式变更流程。
