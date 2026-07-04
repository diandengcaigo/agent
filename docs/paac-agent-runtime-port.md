# PAAC-157 Agent Runtime Port Boundary

更新时间：2026-06-28

## 目的

把 Agent runtime 的入口边界固定下来，明确当前仓库已经有哪些 runtime 目录、provider catalog 和验收入口，哪些能力仍然只是后续 adapter / gateway 扩展。

## 当前现实

- 当前仓库已经有 runtime provider catalog，可通过管理面和服务层查询。
- 企业验收与交付 dossier 已经把 runtime catalog 作为一条检查信号。
- `PAAC-157..166` 仍然只是一组 runtime 扩展目录，尚未落成完整 adapter 生态。

## 决策

1. 继续把 runtime provider catalog 作为当前可复核入口。
2. `PAAC-157` 先固定 port boundary，不把 LangGraph / OpenAI Agents SDK / A2A 等扩展一次性塞进主流程。
3. 后续 adapter 只允许沿着这个 port boundary 单独接入，不回写到 PAAC 核心域。

## 现有边界

- `runtime-provider-catalog.ts` 作为当前 runtime 目录源。
- `/api/runtime/providers` 作为查询入口。
- `/management/paac` 作为控制面入口。
- `paac-enterprise-acceptance` / `paac-delivery-dossier` 作为验收参考。

## 不做的事情

- 不把 runtime provider catalog 伪装成已经支持所有外部 runtime。
- 不把 adapter 扩展写回项目 / 任务 / 审批核心域。
- 不在没有独立边界的情况下把多个 runtime 一起合并进主流程。

## 推荐顺序

1. 先保留 runtime provider catalog。
2. 再把 `PAAC-157` 的门禁和证据固定下来。
3. 再补 [`docs/paac-agent-runtime-port-operator.md`](./paac-agent-runtime-port-operator.md)，把现场操作手册收口。
4. 之后再按 `PAAC-158..166` 逐个补 adapter / gateway / benchmark。

## 关联

- [`docs/paac-agent-runtime-port-operator.md`](./paac-agent-runtime-port-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/app/api/runtime/providers/route.ts`](../src/app/api/runtime/providers/route.ts)
- [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts)
- [`src/server/paac-delivery-dossier.ts`](../src/server/paac-delivery-dossier.ts)
