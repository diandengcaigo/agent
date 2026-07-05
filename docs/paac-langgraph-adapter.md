# PAAC-158 LangGraph Adapter Standardization Boundary

更新时间：2026-06-28

## 目的

把 LangGraph 相关的 runtime 标准化边界固定下来，明确它在当前仓库里只是一个可选 adapter contract，不是对现有 orchestrator / AgentRunner 的替换。

## 当前现实

- 当前仓库已经有内建 orchestrator、task/event/approval 闭环和 runtime provider catalog。
- `specs/17-orchestrator-plan-review.md` 已把 LangGraph 视为 workflow / DAG framework 的候选方向。
- 目前还没有 LangGraph runtime wiring，也没有把 plan graph 直接接到主流程。

## 决策

1. LangGraph 只作为标准化 adapter contract，不直接接管当前 orchestrator。
2. 任何 LangGraph 集成都必须保留现有 StreamEvent、MessagePart、workspace sandbox 和 tool approval 边界。
3. 当前仓库不承诺把计划编排切到外部 DAG 框架，只承诺把输入输出契约和验证口径固定下来。

## 标准化范围

- 计划输入和输出的 shape 要可映射到现有 task / event / approval 流。
- tool 调用必须继续经过现有审批和工作区边界。
- 运行结果必须继续落到现有审计和验收路径。
- error / cancel / retry 语义要和现有 run contract 对齐。

## 不做的事情

- 不把 LangGraph 伪装成已经接管 orchestrator。
- 不绕过现有 StreamEvent 契约。
- 不把 adapter 标准化做成新的核心调度系统。

## 推荐顺序

1. 保留现有 orchestrator 作为默认路径。
2. 固定 LangGraph adapter contract 和边界。
3. 再补 [`docs/paac-langgraph-adapter-operator.md`](./paac-langgraph-adapter-operator.md)，把现场操作手册收口。
4. 再看是否需要把具体 workflow / DAG 试点独立接入。
5. 最后才考虑把更多 runtime 方案纳入统一目录。

## 关联

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-langgraph-adapter-operator.md`](./paac-langgraph-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`specs/17-orchestrator-plan-review.md`](../specs/17-orchestrator-plan-review.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts)
