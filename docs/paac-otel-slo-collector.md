# PAAC-139 OTel / SLO Collector Boundary

更新时间：2026-06-28

## 目标

把 `PAAC-139` 的外部 collector 边界单独收口。
这页只回答一个问题：本地 OTel 配置和观测摘要，离真正的外部 tracing backend 还差什么。

## 当前状态

- 本地观测摘要已存在。
- `usage coverage`、`audit freshness`、`project freshness` 已可复核。
- `OTEL_EXPORTER_OTLP_ENDPOINT`、`OTEL_SERVICE_NAME`、`OTEL_EXPORTER_OTLP_PROTOCOL` 等位点已经可以被读到或填报。
- 外部 collector / tracing backend 尚未接入。

## 现场检查

| 项目 | 通过条件 | 当前口径 |
|---|---|---|
| Export endpoint | 本地配置可读 | `pass` |
| Service name | 服务名可读 | `pass` |
| Protocol | 协议可读 | `pass` |
| Collector wiring | 外部 collector 可连通 | `warn` |
| Backend evidence | 能提供后端连通证据 | `warn` |

## 接入前检查

1. 先确认本地摘要里是否存在 exporter endpoint。
2. 再确认 service name 和 protocol 是否写入运行记录。
3. 如果 collector 还没接通，保持 `warn`，不要写成外部平台已上线。
4. 如果 collector 已接通，额外保存连通性证据和后端名字。

## 不做的事

- 不把本地配置误写成外部 backend 已接收。
- 不把 `warn` 解释成失败。
- 不在缺少独立证据时写“已上线”。

## 关联

- [`docs/paac-otel-slo.md`](./paac-otel-slo.md)
- [`docs/paac-otel-slo-gate.md`](./paac-otel-slo-gate.md)
- [`docs/paac-observability-operator.md`](./paac-observability-operator.md)
- [`docs/paac-otel-slo-collector.md`](./paac-otel-slo-collector.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
