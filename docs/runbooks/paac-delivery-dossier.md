# PAAC Delivery Dossier Runbook

更新时间：2026-06-28

## 目的

执行交付 dossier，确认支持包、合规基线、运行目录和冻结入口都能被一条运行记录串起来。

## 前置条件

- 企业验收已经可以运行。
- 目标项目已在管理面可见。

## 执行步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 选择项目。
3. 点击 `Run dossier`。
4. 记录 dossier summary 和 checks。
5. 复核 [`docs/paac-support-pack.md`](../paac-support-pack.md) 和 [`docs/paac-freeze-baseline.md`](../paac-freeze-baseline.md)。

## 预期结果

- 返回的 dossier 结果包含 `passed`、`checks` 和 `summary`。
- 运行证据应能回收成支持包材料。

## 证据

- [`src/server/paac-delivery-dossier.ts`](../../src/server/paac-delivery-dossier.ts)
- [`src/app/api/projects/[id]/delivery-dossier/route.ts`](../../src/app/api/projects/[id]/delivery-dossier/route.ts)
- [`docs/paac-support-pack.md`](../paac-support-pack.md)
- [`docs/paac-freeze-baseline.md`](../paac-freeze-baseline.md)
