# PAAC-165 LlamaIndex Retrieval Adapter Boundary

更新时间：2026-06-28

## 目的

把 LlamaIndex retrieval sidecar 的边界固定下来，明确它只是检索适配层，不是当前仓库的默认 runtime 或 provider 路径。

## 当前现实

- 当前仓库已经有 runtime port boundary、adapter 标准化边界和外部 gateway 边界。
- LlamaIndex 目前没有独立 wiring。
- 当前运行态仍然以内建 orchestrator 和现有 adapter 为主。

## 决策

1. LlamaIndex 只做 retrieval 适配，不直接进入默认运行路径。
2. 任何 retrieval 适配都必须保留现有 StreamEvent、MessagePart、workspace sandbox 和 tool approval 边界。
3. 当前仓库只承诺把 retrieval 输入、输出、错误和回收语义标准化，不承诺立即推广成通用 retrieval runtime。

## 适配范围

- retrieval 输入的结构要可映射到现有任务和事件模型。
- 读取 workspace / artifact / 证据时必须继续遵守沙箱和审批边界。
- 结果必须能回落到现有审计和验收路径。
- 失败、超时和取消语义要可观测、可回放。

## 不做的事情

- 不把 LlamaIndex 伪装成已经接入生产运行态。
- 不把 retrieval 适配做成核心调度系统。
- 不绕过现有审计与沙箱边界。

## 推荐顺序

1. 先保留现有 orchestrator / adapter 路径。
2. 固定 LlamaIndex retrieval contract。
3. 再补 [`docs/paac-llamaindex-retrieval-adapter-operator.md`](./paac-llamaindex-retrieval-adapter-operator.md)，把现场操作手册收口。
4. 再决定是否需要独立试点 wiring。
5. 最后才考虑是否把试点结果纳入 runtime 目录。

## 关联

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-llamaindex-retrieval-adapter-operator.md`](./paac-llamaindex-retrieval-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md)
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
