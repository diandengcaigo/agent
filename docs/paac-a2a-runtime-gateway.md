# PAAC-160 A2A Runtime Gateway Boundary

更新时间：2026-06-28

## 目的

把 A2A runtime gateway 的边界固定下来，明确它只负责外部 agent 的接入层和协议层，不接管现有 PAAC 核心域。

## 当前现实

- 当前仓库已经有 runtime provider catalog、runtime port boundary 和 adapter 标准化边界。
- 现有运行态仍然以内部 orchestrator 和现有 adapter 为主。
- 目前还没有 A2A runtime gateway wiring，也没有外部 agent 网络接入路径。

## 决策

1. A2A 只作为外部 gateway contract，不替换现有 provider / adapter / orchestrator。
2. 任何 A2A 接入都必须保留现有 StreamEvent、MessagePart、workspace sandbox 和 tool approval 边界。
3. 当前仓库不承诺把外部 agent 网络直接暴露给主流程，只承诺把 gateway 输入输出契约标准化。

## 标准化范围

- gateway 只负责协议转译和入口控制。
- 外部 agent 的认证、授权、速率限制和审批语义必须显式化。
- 任务、事件和审计记录必须仍然落到现有 PAAC 路径。
- A2A 只作为边界层，不作为新的调度内核。

## 不做的事情

- 不把 A2A 伪装成已经接入生产运行态。
- 不绕过现有审批、审计和工作区沙箱。
- 不把 gateway 标准化做成新的核心 agent 平台。

## 推荐顺序

1. 保留现有 orchestrator / adapter 路径。
2. 固定 A2A gateway contract 和边界。
3. 再补 [`docs/paac-a2a-runtime-gateway-operator.md`](./paac-a2a-runtime-gateway-operator.md)，把现场操作手册收口。
4. 再考虑是否做外部 agent 试点。
5. 最后才考虑把更多外部 provider 纳入统一目录。

## 关联

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-a2a-runtime-gateway-operator.md`](./paac-a2a-runtime-gateway-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
