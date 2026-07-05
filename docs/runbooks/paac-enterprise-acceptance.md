# PAAC Enterprise Acceptance Runbook

更新时间：2026-06-28

## 目的

执行 PAAC 企业验收，并确认验收结果、检查项和证据可在控制台与文档里复核。

## 前置条件

- `pnpm dev` 或等价本地服务已经启动。
- `http://localhost:3000/api/platform` 返回 200。
- 至少有一个可选的 PAAC Project。

## 执行步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 在 `Project selector` 里选择一个项目。
3. 点击 `Run acceptance`。
4. 记录页面上的 `Acceptance` 结果和 `Run output`。
5. 对照 [`docs/paac-control-evidence.md`](../paac-control-evidence.md) 记录证据入口。

## 预期结果

- 返回的 acceptance run 有 `passed` 和 `checks`。
- 页面显示的 blocker 与 summary 可读。
- 运行结果能够回到控制台和文档中复核。

## 证据

- [`src/server/paac-enterprise-acceptance.ts`](../../src/server/paac-enterprise-acceptance.ts)
- [`src/app/api/projects/[id]/enterprise-acceptance/route.ts`](../../src/app/api/projects/[id]/enterprise-acceptance/route.ts)
- [`docs/paac-control-evidence.md`](../paac-control-evidence.md)
