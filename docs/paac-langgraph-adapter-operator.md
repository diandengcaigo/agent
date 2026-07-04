# PAAC-158 LangGraph Adapter Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-158` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库里 LangGraph 还只是契约层还是已经进入 wiring。
2. 什么时候必须继续保留内建 orchestrator 作为默认路径。
3. 现场复核时应该先看哪些边界和证据。
4. 什么时候才适合把具体 workflow / DAG 试点独立成实现 PR。

## 当前实现

- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)
- [`docs/paac-langgraph-adapter-evidence.md`](./paac-langgraph-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`specs/17-orchestrator-plan-review.md`](../specs/17-orchestrator-plan-review.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `LangGraph adapter`、`LangGraph gate` 和 `LangGraph evidence`。
3. 打开 [`specs/17-orchestrator-plan-review.md`](../specs/17-orchestrator-plan-review.md) 复核计划编排边界。
4. 再看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 确认 runtime 扩展仍然独立推进。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Default orchestrator | `________` | `specs/17-orchestrator-plan-review.md` | 内建 orchestrator 仍是默认路径才算 `pass` |
| Runtime port boundary | `________` | `docs/paac-agent-runtime-port.md` | 运行时边界已固定才算 `pass` |
| LangGraph contract | `________` | `docs/paac-langgraph-adapter.md` | 只要契约已说明才算 `pass` |
| Stream compatibility | `________` | `docs/paac-langgraph-adapter-gate.md` | 不破坏 StreamEvent / MessagePart 才算 `pass` |
| Adapter wiring | `________` | `docs/paac-langgraph-adapter-evidence.md` | 真正接入 wiring 后才填 `pass` |

## 判定口径

- `pass` 只表示 LangGraph 已标准化到契约层。
- `warn` 只表示 adapter wiring 还没有真正接入。
- `fail` 表示默认 orchestrator、runtime 边界或计划编排契约不可复核。

## 不做的事

- 不把 LangGraph 误写成已经接管 orchestrator。
- 不绕过现有 StreamEvent、MessagePart、workspace sandbox 和 tool approval 边界。
- 不把 adapter 标准化做成新的核心调度系统。

## 什么时候继续推进

- 需要保留内建 orchestrator 作为默认路径时。
- LangGraph 只需要作为标准化 adapter contract，而不是替换主流程时。
- 要把具体 workflow / DAG 试点独立出来时。

## 验收模板

- [x] `docs/paac-langgraph-adapter.md` 已说明边界和非目标。
- [x] `docs/paac-langgraph-adapter-gate.md` 已写成可执行门禁。
- [x] `docs/paac-langgraph-adapter-evidence.md` 已挂好证据入口。
- [x] `specs/17-orchestrator-plan-review.md` 仍与当前运行态一致。
- [x] `/management/paac` 可直接看到 LangGraph adapter 入口。

## 关联

- [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md)
- [`docs/paac-langgraph-adapter-evidence.md`](./paac-langgraph-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
- [`specs/17-orchestrator-plan-review.md`](../specs/17-orchestrator-plan-review.md)
