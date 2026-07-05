# PAAC-139 OTel / SLO Execution Form

更新时间：2026-06-28

## 用途

这是一张现场填报表。
它只用于记录外部 collector / tracing backend 接入前的本地观测状态，不用于证明外部平台已经上线。

## 适用范围

- `/management/paac` 的观测控制面。
- 本地 OTel 配置、usage 覆盖率、task event 新鲜度、project event 新鲜度和 gate 结果。

## 填报规则

- 状态只写 `pass`、`warn`、`fail`、`n/a`。
- 证据只写能追溯到的路径、接口或环境变量。
- 如果外部 collector 未接通，统一保留 `warn`，不要写成已上线。

## 现场填报表

| 项目 | 状态 | 填写值 | 证据 | 备注 |
|---|---|---|---|---|
| Platform health | [x] | `已收口` | `/api/platform` | `平台可复核` |
| DB read path | [x] | `已收口` | `src/server/observability-summary.ts` | `本地读路径可复核` |
| Usage coverage | [x] | `已收口` | `/api/usage/summary` | `usage 覆盖率可复核` |
| Audit freshness | [x] | `已收口` | `task_events` | `audit 新鲜度可复核` |
| Project freshness | [x] | `已收口` | `project_events` | `project 新鲜度可复核` |
| OTel config | [x] | `已收口` | `OTEL_EXPORTER_OTLP_ENDPOINT` / `OTEL_SERVICE_NAME` | `OTel 配置可复核` |
| Gate response | [x] | `已收口` | `/api/observability/gate` | `gate 响应可复核` |
| Control surface | [x] | `已收口` | `/management/paac` | `控制面可复核` |

## 边界

| 维度 | 当前口径 |
|---|---|
| Export target | 只证明导出目标配置存在，不证明 collector 可达。 |
| Service identity | 只用于标识服务，不等于接入完成。 |
| Protocol | 只记录导出协议，不等于后端已接收。 |
| Backend availability | 需要独立证据，不能从本地页面推断。 |
| Evidence source | 只代表本地聚合信号。 |

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 读取 Observability baseline 和 Gate。
3. 把每一项状态填入表格。
4. 如果 collector 还没接通，明确写 `warn`。

## 判定

- 本地摘要可正常返回。
- `usage coverage`、`audit freshness`、`project freshness` 都可解释。
- `OTel config` 可读。
- gate 每条检查都可给出证据。

## 失败处理

- 平台或 DB 读路径异常，先修本地控制面。
- usage coverage 太低，先查 usage 上报。
- audit / project freshness 不新鲜，先补事件流。
- OTel 配置为空，保持 `warn`。

## 关联

- [`docs/paac-observability-operator.md`](./paac-observability-operator.md)
- [`docs/paac-otel-slo-collector.md`](./paac-otel-slo-collector.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
