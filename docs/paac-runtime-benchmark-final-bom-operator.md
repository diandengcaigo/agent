# PAAC-166 Runtime Benchmark 与最终 BOM Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-166` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库的 benchmark 和 final BOM 还是收口层还是已经进入 wiring。
2. 什么时候必须先看 `PAAC-157..165` 的边界和证据。
3. 现场复核时应该先看哪些目录和证据。
4. 什么时候才适合把 benchmark / BOM 输出独立成实现 PR。

## 当前实现

- [`docs/paac-runtime-benchmark-final-bom.md`](./paac-runtime-benchmark-final-bom.md)
- [`docs/paac-runtime-benchmark-final-bom-gate.md`](./paac-runtime-benchmark-final-bom-gate.md)
- [`docs/paac-runtime-benchmark-final-bom-evidence.md`](./paac-runtime-benchmark-final-bom-evidence.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md)
- [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md)
- [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md)
- [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md)
- [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md)
- [`docs/paac-crewai-contract-spike.md`](./paac-crewai-contract-spike.md)
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Runtime benchmark / final BOM`、`Benchmark gate` 和 `Benchmark evidence`。
3. 打开 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 复核 `PAAC-157..165` 的收口状态。
4. 再看 [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md) 作为 benchmark 的输入边界。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Runtime catalog | `________` | `docs/paac-runtime-extension-prs.md` | runtime catalog 可查询才算 `pass` |
| Contract coverage | `________` | `docs/paac-runtime-extension-prs.md` | `PAAC-157..165` 都已收口才算 `pass` |
| Benchmark boundary | `________` | `docs/paac-runtime-benchmark-final-bom.md` | benchmark 边界已说明才算 `pass` |
| Final BOM boundary | `________` | `docs/paac-runtime-benchmark-final-bom.md` | final BOM 边界已说明才算 `pass` |
| Benchmark wiring | `________` | `docs/paac-runtime-benchmark-final-bom-evidence.md` | 真正接入 wiring 后才填 `pass` |

## 判定口径

- `pass` 只表示 benchmark / final BOM 已收口到目录层。
- `warn` 只表示 benchmark wiring 还没有真正接入。
- `fail` 表示 runtime catalog、contract coverage 或收口边界不可复核。

## 不做的事

- 不把 benchmark 当成生产压测的替身。
- 不把 BOM 当成“已经全部接入”的虚假清单。
- 不把最终收口写成新的默认 runtime 迁移计划。

## 什么时候继续推进

- 需要复核 `PAAC-157..165` 的边界与证据时。
- 需要把现有 runtime 主线收成一个可对外展示的目录时。
- 要把 benchmark / BOM 输出独立成实现 PR 时。

## 验收模板

- [x] `docs/paac-runtime-benchmark-final-bom.md` 已说明边界和非目标。
- [x] `docs/paac-runtime-benchmark-final-bom-gate.md` 已写成可执行门禁。
- [x] `docs/paac-runtime-benchmark-final-bom-evidence.md` 已挂好证据入口。
- [x] final BOM 仅记录已收口 runtime 目录。
- [x] `/management/paac` 可直接看到 benchmark / final BOM 入口。

## 关联

- [`docs/paac-runtime-benchmark-final-bom-gate.md`](./paac-runtime-benchmark-final-bom-gate.md)
- [`docs/paac-runtime-benchmark-final-bom-evidence.md`](./paac-runtime-benchmark-final-bom-evidence.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md)
- [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md)
