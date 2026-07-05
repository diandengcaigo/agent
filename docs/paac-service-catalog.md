# PAAC-34 Service Catalog / Cross-team Contracts

更新时间：2026-06-29

## 目标

把跨团队调用需要的服务目录、版本契约、兼容窗口和 SLO 口径统一收敛到当前仓库里的第一类对象。

## 当前边界

1. service catalog 只负责记录和检查服务契约，不替代 decision ledger、authority 或权限系统。
2. provider 侧要显式声明 `contractVersion`、`compatibilityWindow`、`sloMs` 和 `availabilityTargetBps`。
3. consumer 侧要通过 binding 记录依赖版本和兼容窗口。
4. 绑定不对齐、服务被标记为 deprecated 或 binding 处于 blocked 时，summary 视为 BLOCKED。

## 证据入口

- [`src/server/service-catalog-service.ts`](../src/server/service-catalog-service.ts)
- [`src/app/api/projects/[id]/service-catalog/route.ts`](../src/app/api/projects/[id]/service-catalog/route.ts)
- [`src/server/service-catalog-service.test.ts`](../src/server/service-catalog-service.test.ts)

## 验收口径

- 能创建服务条目并绑定 consumer project。
- 能按 project 查询 summary，并看见 version / compatibility / SLO。
- 绑定版本或兼容窗口不一致时，summary 能标记 BLOCKED。

