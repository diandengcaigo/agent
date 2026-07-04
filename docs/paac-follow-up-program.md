# PAAC Follow-up Program

更新时间：2026-06-30

> 这份文档把 `docs/paac-follow-up-watchlist.md` 里的观察项拆成可推进的试点包。
>
> 它不表示这些能力已经完成，只表示后续如果要往前推，应该先做什么、怎么判断这一步够不够。
>
> 首个可执行试点见 [`docs/paac-runtime-wiring-trial.md`](./paac-runtime-wiring-trial.md)。
> 外部控制面 grouped trial 见 [`docs/paac-control-plane-wiring-trial.md`](./paac-control-plane-wiring-trial.md)。
> provider smoke matrix 见 [`docs/paac-provider-smoke-matrix.md`](./paac-provider-smoke-matrix.md)。
> 资格认定服务见 [`docs/paac-qualification-service.md`](./paac-qualification-service.md)。
> staging evidence loop 见 [`docs/paac-staging-evidence-loop.md`](./paac-staging-evidence-loop.md)。
> K8s / rollout expansion 见 [`docs/paac-k8s-rollout-expansion.md`](./paac-k8s-rollout-expansion.md)。
> Control-plane wiring expansion 见 [`docs/paac-control-plane-wiring-expansion.md`](./paac-control-plane-wiring-expansion.md)。
> 结构化数据也可通过 [`/api/paac/follow-up-program`](/api/paac/follow-up-program) 读取。
> 当前 [`/management/paac`](/management/paac) 已接入这组 follow-up 试点，并提供项目级 `qualification-service` / `staging-evidence-loop` 的直接运行入口，以及 control-plane / rollout 的结果卡。

## 1. 执行顺序

1. 外部 runtime wiring 试点
2. 外部 policy / identity / secret / webhook wiring
3. 更广 provider smoke 覆盖
4. 独立验收 / 资格认定服务
5. 外部 staging 证据回路
6. K8s / rollout 扩展

## 2. 试点包

### 2.1 外部 runtime wiring 试点

目的：

- 把一个已经标准化的 runtime 边界推进到真实 wiring。
- 让 adapter 行为、路由行为和迁移成本第一次进入可观测范围。

建议首个试点：

- 从已经有 contract / evidence / gate 的 runtime 边界里选一个最小对象。
- 保持这次试点只开一条 wiring 线，不要同时接多个 runtime。

最小产物：

- wiring checklist
- trial gate
- trial evidence
- runnable checklist
- evidence output
- management / project-level entry

结束信号：

- 有一条真实接入路径被执行过。
- 能说明 adapter 侧、路由侧、迁移侧各自的限制。

### 2.2 外部 policy / identity / secret / webhook wiring

目的：

- 把本地基线和外部控制面之间的迁移路径拆开。

建议拆法：

- policy 试点
- identity 试点
- secret 试点
- webhook 试点

最小产物：

- 每条试点一份边界说明
- 每条试点一份迁移条件
- 每条试点一份回滚口径

结束信号：

- 任何一条控制面 wiring 都不再依赖模糊口头约定。
- 外部控制面替换路径能被单独验证。

当前新增的最小入口：

- `src/server/paac-control-plane-wiring-expansion.ts`
- `src/app/api/paac/control-plane-wiring-expansion/route.ts`
- `docs/paac-control-plane-wiring-expansion.md`

### 2.3 更广 provider smoke 覆盖

目的：

- 把 provider smoke 从“正式门禁已满足”推进到“覆盖面可扩展”。

建议产物：

- provider smoke matrix
- provider 级别的 smoke 触发顺序
- provider drift 的回收步骤

结束信号：

- 新 provider 接入时，能知道应该补哪条 smoke。
- prompt drift / adapter drift 能被归类到具体 provider。

### 2.4 独立验收 / 资格认定服务

目的：

- 把当前仓内企业验收拆成更产品化的独立能力。

建议拆法：

- runner
- evidence bundle
- qualification status

结束信号：

- 验收不再只是一套仓内页面，而是能作为独立服务被复用。
- 证据、状态和结论可以分开消费。

当前新增的最小入口：

- `src/server/paac-qualification-service.ts`
- `src/app/api/projects/[id]/qualification-service/route.ts`
- `docs/paac-qualification-service.md`

### 2.5 外部 staging 证据回路

目的：

- 把正式发布前的 staging / 灰度验证证据单独收口。

建议产物：

- 统一结果模板
- 回写字段定义
- 失败分类

结束信号：

- staging 结果能稳定回写到同一套证据中枢。
- 阶段失败不会和日常开发证据混在一起。

当前新增的最小入口：

- `src/server/paac-staging-evidence-loop.ts`
- `src/app/api/projects/[id]/staging-evidence-loop/route.ts`
- `docs/paac-staging-evidence-loop.md`

### 2.6 K8s / rollout 扩展

目的：

- 把 Helm、GitOps、CloudNativePG / Valkey 从边界文档推进到可试点的部署线。

建议先做：

- rollout 资源清单
- 集群化迁移条件
- controller / chart / values 的试点入口

结束信号：

- 任何集群化部署都能先判断是否值得进入 rollout 线。
- 本地 release gate 不会被误写成集群化完成。

当前新增的最小入口：

- `src/server/paac-k8s-rollout-expansion.ts`
- `src/app/api/paac/k8s-rollout-expansion/route.ts`
- `docs/paac-k8s-rollout-expansion.md`

## 3. 交接规则

- 这份文档只负责“下一步怎么开始”。
- 一旦某条线进入真实实现，就把它移到专题文档或 runtime PR。
- 如果某条线在实现中暴露出新的阻塞项，再回写到 gap registry 或 diff ledger。
