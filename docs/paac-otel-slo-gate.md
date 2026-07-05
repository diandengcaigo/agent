# PAAC-139 OTel / SLO Gate

更新时间：2026-06-28

## 目的

把 `PAAC-139` 收成一张门禁页，明确当前仓库已经具备哪些本地观测信号，以及什么时候才算真的接通外部 collector / tracing backend。

## 当前状态

- 本地观测摘要已存在。
- usage coverage、audit freshness、project freshness 已有可读口径。
- OTel 配置位点已存在。
- 外部 collector / tracing backend 尚未接入。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Platform health | 平台探针可读 | `pass` |
| DB read path | 本地读路径可复核 | `pass` |
| Usage coverage | usage 统计可读 | `pass` / `warn` / `fail` |
| Audit freshness | task event 新鲜度可解释 | `pass` / `warn` / `fail` |
| Project freshness | project event 新鲜度可解释 | `pass` / `warn` / `fail` |
| OTel config | endpoint 或 service name 可读 | `pass` / `warn` |
| Collector wiring | 外部 collector 可连通 | `warn` |

## Collector 边界

1. 只要还没有外部 collector 证据，就不要把本地 OTel 配置写成“接入完成”。
2. `OTEL_EXPORTER_OTLP_ENDPOINT` / `OTEL_SERVICE_NAME` 只能证明配置存在，不能证明 backend 已接收。
3. 如果已经接通 collector，必须额外保存连通性证据、后端名字和运行时参数。
4. 如果 collector 还未接通，状态继续保留 `warn`。

## 执行顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 读取 `Observability baseline` 与 `Gate`。
3. 打开 [`docs/paac-otel-slo.md`](./paac-otel-slo.md) 复核现场填报表。
4. 打开 [`docs/paac-otel-slo-collector.md`](./paac-otel-slo-collector.md) 复核外部 collector 边界。
5. 如果需要外部 collector，再补连通性证据。

## 记录规则

- `pass` 只表示本地基线成立。
- `warn` 表示需要补配置、补事件流或补外部 collector 证据。
- `fail` 表示本地控制面或信号本身不可用。

## 验收模板

- [x] `docs/paac-otel-slo.md` 已收成现场填报表。
- [x] `docs/paac-otel-slo-collector.md` 已把外部 collector 边界单独收口。
- [x] `docs/paac-otel-slo-gate.md` 可作为操作手册。
- [x] `/management/paac` 可读出观测摘要和 gate。
- [x] 外部 collector 未接入时，门禁状态明确显示 `warn`。

## 关联

- [`docs/paac-otel-slo.md`](./paac-otel-slo.md)
- [`docs/paac-observability-operator.md`](./paac-observability-operator.md)
- [`docs/paac-otel-slo-collector.md`](./paac-otel-slo-collector.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
