# PAAC Follow-up Watchlist

更新时间：2026-06-30

> 这份文档只记录“现在不是阻塞项，但后续一旦要继续扩展，就值得单独跟踪”的新增项。
>
> 它不替代 `docs/paac-gap-registry.md`，也不重复 `docs/paac-diff-ledger.md`。前两者记录当前缺口，这里记录下一阶段的观察点。

## 1. 观察原则

- 只收未来扩展方向，不收当前已完成项。
- 只收值得单独开 PR / 试点 / 验证线的项，不收普通文档润色。
- 如果某项已经变成明确阻塞，再转回 gap registry 或 diff ledger。

## 2. 建议继续跟踪的新增项

| 方向 | 说明 | 下一步动作 | 建议触发条件 |
|---|---|---|---|
| 外部 runtime wiring 试点 | LangGraph / OpenAI Agents SDK / A2A / CrewAI / AgentScope / Dify / Flowise / LlamaIndex 现在主要是标准化边界，后续如果要验证真实接入与路由行为，需要独立 wiring 线。 | 先选 1 个最小试点，写 wiring checklist 和 trial gate，再补一条最小接入证据。 | 当要验证真实 provider/runtime 联通、adapter 行为或迁移成本时 |
| 外部 policy / identity / secret / webhook wiring | OpenFGA / OPA、SPIRE、OpenBao / ESO、APISIX / Svix 目前仍以本地基线和边界文档为主，且已经有独立 control-plane wiring expansion 入口。 | 先拆成 policy、identity、secret、webhook 四个独立试点，分别补边界、迁移条件和回滚口径，并把 grouped trial 拆成 lane 摘要。 | 当要把本地控制面迁移到外部控制面时 |
| 更广 provider smoke 覆盖 | 当前正式 provider gate 已满足，但其他 provider 的 smoke 仍可作为扩展观察项。 | 补 provider smoke matrix，明确 OpenAI / Anthropic / OpenAI-compatible 之外的覆盖顺序和缺口。 | 当新增 provider、出现 prompt drift 或 adapter drift 时 |
| 独立验收 / 资格认定服务 | 企业验收已经有了独立的资格认定入口，但 runner、evidence bundle、qualification status 仍值得继续拆层。 | 把现有 enterprise acceptance 拆成 runner、evidence bundle、qualification status 三层，并把资格结论做成可复用服务。 | 当验收需要脱离仓内闭环、成为独立能力时 |
| 外部 staging 证据回路 | 现有手册已固定，且已经有独立 staging evidence loop 入口，但真实外部环境的执行与回写仍应单独留证。 | 为 staging 建单独 evidence 回路，固定结果模板、回写字段和失败分类，并把 loop 输出做成可消费服务。 | 当进入正式发布前 staging 或灰度验证时 |
| K8s / rollout 扩展 | Helm、GitOps、CloudNativePG / Valkey 目前仍以边界与本地基线为主，且已经有独立 rollout expansion 摘要入口。 | 先补 rollout 资源清单和集群化迁移条件，再考虑 controller / chart / values 的试点，并把扩展摘要做成可读服务。 | 当部署目标切换到集群化、滚动升级或外部 HA 栈时 |

## 3. 推荐跟踪顺序

1. 外部 runtime wiring 试点
2. 外部 policy / identity / secret / webhook wiring
3. 更广 provider smoke 覆盖
4. 独立验收 / 资格认定服务
5. 外部 staging 证据回路
6. K8s / rollout 扩展

## 4. 建议处理方式

- 继续开发时，优先看 `docs/paac-gap-registry.md` 和 `docs/paac-diff-ledger.md`。
- 当上面两份都没有新缺口，但你又要往外扩能力时，再看这份 watchlist。
- 如果某项进入实际实现，给它单独开专题文档或 runtime PR，不要直接堆回主入口。
- 如果要开始推进，先看 [`docs/paac-follow-up-program.md`](./paac-follow-up-program.md)。
