# PAAC-165 LlamaIndex Retrieval Adapter Gate

更新时间：2026-06-28

## 目的

把 `PAAC-165` 收成一张门禁页，明确 LlamaIndex retrieval 现在已经复核了什么，以及哪些条件下才算真的可以进入试点。

## 当前状态

- 内建 orchestrator 仍然是默认路径。
- LlamaIndex 仍然只是 retrieval adapter contract。
- runtime provider catalog 和 runtime port boundary 已存在。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Default orchestrator | 当前仓库仍以内建 orchestrator 为默认 | `pass` |
| Runtime port boundary | `PAAC-157` 已固定 runtime port | `pass` |
| Adapter standardization | `PAAC-158` / `PAAC-159` 已固定 adapter contract | `pass` |
| Gateway boundary | `PAAC-160` 已固定 A2A gateway boundary | `pass` |
| Retrieval contract | LlamaIndex 检索边界已说明 | `pass` |
| Retrieval wiring | LlamaIndex 试点 wiring 已接入 | `warn` |

## 执行顺序

1. 查看 [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)。
2. 查看 [`docs/paac-dify-flowise-provider-adapter-gate.md`](./paac-dify-flowise-provider-adapter-gate.md)。
3. 查看 [`docs/paac-llamaindex-retrieval-adapter-evidence.md`](./paac-llamaindex-retrieval-adapter-evidence.md)。
4. 如果要做试点，再单独把 LlamaIndex retrieval 拆成实现 PR。

## 记录规则

- `pass` 只表示 retrieval contract 已明确。
- `warn` 只表示 retrieval wiring 仍未接入。
- 任何改变默认 orchestrator 路径的动作，都要重新做门禁复核。

## 验收模板

- [x] `docs/paac-llamaindex-retrieval-adapter.md` 已说明边界和非目标。
- [x] `docs/paac-llamaindex-retrieval-adapter-gate.md` 可作为操作手册。
- [x] `docs/paac-llamaindex-retrieval-adapter-operator.md` 已把现场执行表补齐。
- [x] `docs/paac-llamaindex-retrieval-adapter-evidence.md` 已挂好证据入口。
- [x] LlamaIndex 试点不影响现有默认路径。

## 关联

- [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md)
- [`docs/paac-llamaindex-retrieval-adapter-operator.md`](./paac-llamaindex-retrieval-adapter-operator.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-agent-runtime-port-gate.md`](./paac-agent-runtime-port-gate.md)
- [`docs/paac-dify-flowise-provider-adapter-gate.md`](./paac-dify-flowise-provider-adapter-gate.md)
