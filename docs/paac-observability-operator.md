# PAAC Observability Operator Guide

更新时间：2026-06-28

## 目标

把 `/management/paac` 里的观测卡片变成一张操作手册：一眼能看出平台健康、usage 覆盖、audit 新鲜度、project event 新鲜度和 OTel 配置状态。

## 当前实现

- [`src/server/observability-summary.ts`](../src/server/observability-summary.ts)
- [`src/server/observability-gate.ts`](../src/server/observability-gate.ts)
- [`src/app/api/observability/summary/route.ts`](../src/app/api/observability/summary/route.ts)
- [`src/app/api/observability/gate/route.ts`](../src/app/api/observability/gate/route.ts)
- [`docs/paac-otel-slo.md`](./paac-otel-slo.md)

## 操作步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 先看 `Observability baseline` 卡片里的 `Uptime`、`Audit events`、`Usage coverage`、`OTel`。
3. 再看 `OTel config` 是否已经指向真实 exporter endpoint。
4. 最后看 `Gate` 卡片里 `usage-coverage`、`audit-freshness`、`project-freshness` 和 `otel-config` 四项。

## 判定口径

| 项 | 通过 | 需要关注 |
|---|---|---|
| Platform health | 平台能返回宿主平台信息 | 平台探针异常 |
| DB read path | 观测摘要可正常读取 | DB 读路径退化 |
| Usage coverage | 运行数据覆盖率足够高 | 有 usage 空洞 |
| Audit freshness | 最近事件在可接受窗口内 | 审计流不新鲜 |
| Project freshness | 最近 project event 在可接受窗口内 | 项目流不新鲜 |
| OTel config | 至少配置 endpoint 或 service name | 外部导出未接入 |

## 记录要求

- `pass` 只表示本地基线成立，不代表外部 collector 已上线。
- `warn` 要写清楚缺的是配置、数据还是外部 backend。
- `fail` 要有可执行修复项，不要只写“待处理”。

## Collector 边界

1. 先确认本地摘要里是否有 `OTEL_EXPORTER_OTLP_ENDPOINT` 或 `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`。
2. 再确认 `OTEL_SERVICE_NAME` 和 `OTEL_EXPORTER_OTLP_PROTOCOL` 是否写入运行记录。
3. 如果外部 collector 还没接入，继续把状态记录为 `warn`，不要把本地配置误判成外部平台上线。
4. 如果 collector 已接入，额外保存连通性证据和后端名字，避免后续追溯时只剩一张本地控制页。

## 接入前检查

在完成任何外部 collector 接入前，先确认：

- [`docs/paac-otel-slo.md`](./paac-otel-slo.md) 里的接入前 checklist 表格已经能全部解释。
- `usage coverage`、`audit freshness`、`project freshness` 的波动都有本地证据。
- `OTel config` 的值和 `warn` / `pass` 语义没有混淆。
- 如果没有独立的 collector 证据，就不要把本地页面写成“已上线”。

## 验收模板

- [x] `/api/observability/summary` 可返回摘要。
- [x] `/api/observability/gate` 可返回门禁。
- [x] `/management/paac` 的观测卡片可读。
- [x] `usage coverage` 和 `audit freshness` 可以直接看到。
- [x] `project freshness` 可以直接看到。
- [x] OTel 配置空值时显示为 `warn`。
- [x] 外部 collector 接通前，文档和页面都不会把本地配置误写成上线完成。

## 结论

这不是外部观测平台的替代，而是本地控制面在 collector 到位前的固定操作手册。
