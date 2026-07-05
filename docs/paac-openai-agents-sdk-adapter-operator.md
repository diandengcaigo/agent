# PAAC-159 OpenAI Agents SDK Adapter Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-159` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库里 OpenAI Agents SDK 还只是契约层还是已经进入 wiring。
2. 什么时候必须继续保留 `custom` / `codex` provider 路径作为默认方式。
3. 现场复核时应该先看哪些边界和证据。
4. 什么时候才适合把 SDK 试点独立成实现 PR。

## 当前实现

- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md)
- [`docs/paac-openai-agents-sdk-adapter-gate.md`](./paac-openai-agents-sdk-adapter-gate.md)
- [`docs/paac-openai-agents-sdk-adapter-evidence.md`](./paac-openai-agents-sdk-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `OpenAI Agents SDK adapter`、`OpenAI Agents SDK gate` 和 `OpenAI Agents SDK evidence`。
3. 打开 [`docs/paac-langgraph-adapter-gate.md`](./paac-langgraph-adapter-gate.md) 复核上游 workflow contract。
4. 再看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 确认 runtime 扩展仍然独立推进。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Existing provider paths | `________` | `docs/paac-openai-agents-sdk-adapter-gate.md` | `custom` / `codex` 仍可用才算 `pass` |
| Runtime port boundary | `________` | `docs/paac-agent-runtime-port.md` | 运行时边界已固定才算 `pass` |
| LangGraph contract | `________` | `docs/paac-langgraph-adapter.md` | workflow 标准化边界已固定才算 `pass` |
| SDK contract | `________` | `docs/paac-openai-agents-sdk-adapter.md` | SDK 适配边界已说明才算 `pass` |
| SDK wiring | `________` | `docs/paac-openai-agents-sdk-adapter-evidence.md` | 真正接入 wiring 后才填 `pass` |

## 判定口径

- `pass` 只表示 OpenAI Agents SDK 已标准化到契约层。
- `warn` 只表示 SDK wiring 还没有真正接入。
- `fail` 表示默认 provider 路径、runtime 边界或 SDK 契约不可复核。

## 不做的事

- 不把 OpenAI Agents SDK 误写成已经替换 `custom` / `codex`。
- 不绕过现有 StreamEvent、MessagePart、workspace sandbox 和 tool approval 边界。
- 不把 SDK 标准化做成新的核心调度系统。

## 什么时候继续推进

- 需要保留现有 provider 路径作为默认方式时。
- SDK 只需要作为可选 contract，而不是替换主流程时。
- 要把具体 SDK 试点独立成实现 PR 时。

## 验收模板

- [x] `docs/paac-openai-agents-sdk-adapter.md` 已说明边界和非目标。
- [x] `docs/paac-openai-agents-sdk-adapter-gate.md` 已写成可执行门禁。
- [x] `docs/paac-openai-agents-sdk-adapter-evidence.md` 已挂好证据入口。
- [x] `custom` / `codex` 现有 provider 路径不受影响。
- [x] `/management/paac` 可直接看到 OpenAI SDK adapter 入口。

## 关联

- [`docs/paac-openai-agents-sdk-adapter-gate.md`](./paac-openai-agents-sdk-adapter-gate.md)
- [`docs/paac-openai-agents-sdk-adapter-evidence.md`](./paac-openai-agents-sdk-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
