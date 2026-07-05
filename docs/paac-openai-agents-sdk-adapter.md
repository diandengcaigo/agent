# PAAC-159 OpenAI Agents SDK Adapter Boundary

更新时间：2026-06-28

## 目的

把 OpenAI Agents SDK 的适配边界固定下来，明确它在当前仓库里只是一个可选 adapter contract，不等于现有 `openai` / `codex` / `custom` provider 路径。

## 当前现实

- 当前仓库已经有 runtime provider catalog，且 `custom` / `codex` 路径可以覆盖 OpenAI-compatible 和 Responses-compatible 运行方式。
- 目前还没有 OpenAI Agents SDK 的独立 wiring。
- 当前运行态仍然以现有 adapter 和 orchestrator 为主，不需要先接入 SDK 才能继续推进 PAAC 主线。

## 决策

1. OpenAI Agents SDK 只作为标准化 adapter contract，不直接替换现有 provider 路径。
2. 任何 SDK 集成都必须保留现有 StreamEvent、MessagePart、workspace sandbox 和 tool approval 边界。
3. 当前仓库只承诺把 SDK 输入输出契约、运行语义和验收口径标准化，不承诺立即上线独立 SDK runtime。

## 标准化范围

- 计划执行语义要与现有 run / release / approval 语义对齐。
- tool 调用必须继续经过既有审批边界。
- 输出事件必须继续映射到现有审计和验收链路。
- provider 选择必须和 `custom` / `codex` 现有目录保持可区分。

## 不做的事情

- 不把 OpenAI Agents SDK 伪装成已经接管现有 runtime。
- 不绕过现有 StreamEvent 契约。
- 不把 SDK 标准化写成新的核心调度系统。

## 推荐顺序

1. 先保留现有 `custom` / `codex` 路径。
2. 固定 OpenAI Agents SDK 的 adapter contract 和边界。
3. 再补 [`docs/paac-openai-agents-sdk-adapter-operator.md`](./paac-openai-agents-sdk-adapter-operator.md)，把现场操作手册收口。
4. 再考虑是否单独做试点 wiring。
5. 最后才考虑把更多 SDK / provider 纳入统一目录。

## 关联

- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-openai-agents-sdk-adapter-operator.md`](./paac-openai-agents-sdk-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`src/server/runtime-provider-catalog.ts`](../src/server/runtime-provider-catalog.ts)
- [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts)
- [`src/server/paac-delivery-dossier.ts`](../src/server/paac-delivery-dossier.ts)
