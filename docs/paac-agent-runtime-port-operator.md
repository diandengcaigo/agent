# PAAC-157 Agent Runtime Port Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-157` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库的 runtime catalog 入口在哪里。
2. 什么时候只算“边界已固定”，什么时候才算“adapter 已接入”。
3. 现场复核时应该先看哪些证据。
4. 哪些 runtime 扩展还必须继续单独推进，不能直接并入主流程。

## 当前实现

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-agent-runtime-port-evidence.md`](./paac-agent-runtime-port-evidence.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/app/api/runtime/providers/route.ts`](../src/app/api/runtime/providers/route.ts)
- [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts)
- [`src/server/paac-delivery-dossier.ts`](../src/server/paac-delivery-dossier.ts)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Agent Runtime Port`、`Agent Runtime Gate` 和 `Agent Runtime Evidence`。
3. 打开 [`/api/runtime/providers`](/api/runtime/providers) 复核 runtime catalog。
4. 再看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 确认 `PAAC-157..166` 仍然按独立 PR 继续推进。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Runtime catalog | `________` | `/api/runtime/providers` | 目录可查询才算 `pass` |
| Management surface | `________` | `/management/paac` | 控制面能直达才算 `pass` |
| Acceptance hook | `________` | `src/server/paac-enterprise-acceptance.ts` | 验收包含 runtime 信号才算 `pass` |
| Dossier hook | `________` | `src/server/paac-delivery-dossier.ts` | 交付 dossier 包含 runtime 信号才算 `pass` |
| Adapter expansion | `________` | `docs/paac-runtime-extension-prs.md` | 只有独立 PR 接入后才能填 `pass` |

## 判定口径

- `pass` 只表示 runtime port boundary 已有可复核入口。
- `warn` 只表示具体 adapter 还没有逐项接入。
- `fail` 表示 catalog、管理面或验收 / 交付信号不可用。

## 不做的事

- 不把 runtime provider catalog 误写成已经支持全部外部 runtime。
- 不把 adapter 扩展写回项目 / 任务 / 审批核心域。
- 不把 LangGraph、OpenAI Agents SDK、A2A 等扩展一次性塞进主流程。

## 什么时候继续推进

- runtime catalog 能稳定查询，但 adapter 仍未进入逐项实现。
- 需要把单个 runtime contract 独立成 PR 时。
- 需要验证 runtime 扩展不会破坏现有 StreamEvent / workspace / approval 边界时。

## 验收模板

- [x] `docs/paac-agent-runtime-port.md` 已写清边界和非目标。
- [x] `docs/paac-agent-runtime-port-gate.md` 已写清门禁和执行顺序。
- [x] `docs/paac-agent-runtime-port-evidence.md` 已挂好证据入口。
- [x] `docs/paac-runtime-extension-prs.md` 仍然把 `PAAC-157..166` 当成独立目录。
- [x] `/management/paac` 可直接看到 runtime providers。

## 关联

- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-agent-runtime-port-evidence.md`](./paac-agent-runtime-port-evidence.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
