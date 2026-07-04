# PAAC-158 LangGraph Adapter Gate

更新时间：2026-06-28

## 目的

把 `PAAC-158` 收成一张门禁页，明确 LangGraph 标准化现在已经复核了什么，以及哪些条件下才算真的可以进入 adapter 试点。

## 当前状态

- 内建 orchestrator 仍然是默认路径。
- LangGraph 仍然只是候选 adapter contract。
- runtime provider catalog 和 runtime port boundary 已存在。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Default orchestrator | 当前仓库仍以内建 orchestrator 为默认 | `pass` |
| Runtime port boundary | `PAAC-157` 已固定 runtime port | `pass` |
| LangGraph contract | LangGraph 适配边界已说明 | `pass` |
| StreamEvent compatibility | 不破坏现有事件契约 | `pass` |
| Adapter wiring | LangGraph runtime wiring 已接入 | `warn` |

## 执行顺序

1. 查看 [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)。
2. 查看 [`specs/17-orchestrator-plan-review.md`](../specs/17-orchestrator-plan-review.md)。
3. 查看 [`docs/paac-langgraph-adapter-evidence.md`](./paac-langgraph-adapter-evidence.md)。
4. 如果要做试点，再单独把 LangGraph adapter 试点拆成实现 PR。

## 记录规则

- `pass` 只表示标准化边界已明确。
- `warn` 只表示 LangGraph wiring 仍未接入。
- 任何改变 orchestrator 默认路径的动作，都要重新做门禁复核。

## 验收模板

- [x] `docs/paac-langgraph-adapter.md` 已说明边界和非目标。
- [x] `docs/paac-langgraph-adapter-gate.md` 可作为操作手册。
- [x] `docs/paac-langgraph-adapter-operator.md` 已把现场执行表补齐。
- [x] `docs/paac-langgraph-adapter-evidence.md` 已挂好证据入口。
- [x] `specs/17-orchestrator-plan-review.md` 与现有运行态保持一致。

## 关联

- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-langgraph-adapter-operator.md`](./paac-langgraph-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
