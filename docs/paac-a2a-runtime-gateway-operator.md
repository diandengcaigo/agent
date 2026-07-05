# PAAC-160 A2A Runtime Gateway Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-160` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库里 A2A 还只是网关契约还是已经进入 wiring。
2. 什么时候必须继续保留现有 orchestrator / adapter 作为默认路径。
3. 现场复核时应该先看哪些边界和证据。
4. 什么时候才适合把外部 agent 试点独立成实现 PR。

## 当前实现

- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-a2a-runtime-gateway-gate.md`](./paac-a2a-runtime-gateway-gate.md)
- [`docs/paac-a2a-runtime-gateway-evidence.md`](./paac-a2a-runtime-gateway-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `A2A runtime gateway`、`A2A gateway gate` 和 `A2A gateway evidence`。
3. 打开 [`docs/paac-openai-agents-sdk-adapter-gate.md`](./paac-openai-agents-sdk-adapter-gate.md) 复核上游 adapter contract。
4. 再看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 确认 runtime 扩展仍然独立推进。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Default orchestrator | `________` | `docs/paac-a2a-runtime-gateway-gate.md` | 内建 orchestrator 仍是默认路径才算 `pass` |
| Runtime port boundary | `________` | `docs/paac-agent-runtime-port.md` | 运行时边界已固定才算 `pass` |
| Adapter standardization | `________` | `docs/paac-langgraph-adapter.md` / `docs/paac-openai-agents-sdk-adapter.md` | 上游 adapter contract 已固定才算 `pass` |
| A2A gateway contract | `________` | `docs/paac-a2a-runtime-gateway.md` | gateway 边界已说明才算 `pass` |
| Gateway wiring | `________` | `docs/paac-a2a-runtime-gateway-evidence.md` | 真正接入 wiring 后才填 `pass` |

## 判定口径

- `pass` 只表示 A2A gateway 已标准化到契约层。
- `warn` 只表示 gateway wiring 还没有真正接入。
- `fail` 表示默认调度路径、runtime 边界或 gateway 契约不可复核。

## 不做的事

- 不把 A2A 误写成已经接入生产运行态。
- 不绕过现有审批、审计和工作区沙箱。
- 不把 gateway 标准化做成新的核心 agent 平台。

## 什么时候继续推进

- 需要保留现有 orchestrator / adapter 路径作为默认方式时。
- A2A 只需要作为外部 gateway contract，而不是替换主流程时。
- 要把外部 agent 试点独立成实现 PR 时。

## 验收模板

- [x] `docs/paac-a2a-runtime-gateway.md` 已说明边界和非目标。
- [x] `docs/paac-a2a-runtime-gateway-gate.md` 已写成可执行门禁。
- [x] `docs/paac-a2a-runtime-gateway-evidence.md` 已挂好证据入口。
- [x] A2A gateway 不影响现有 orchestrator 默认路径。
- [x] `/management/paac` 可直接看到 A2A gateway 入口。

## 关联

- [`docs/paac-a2a-runtime-gateway-gate.md`](./paac-a2a-runtime-gateway-gate.md)
- [`docs/paac-a2a-runtime-gateway-evidence.md`](./paac-a2a-runtime-gateway-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
