# PAAC-165 LlamaIndex Retrieval Adapter Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-165` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库里 LlamaIndex 还只是 retrieval contract 还是已经进入 wiring。
2. 什么时候必须继续保留现有 orchestrator / adapter / gateway 路径作为默认方式。
3. 现场复核时应该先看哪些边界和证据。
4. 什么时候才适合把 retrieval 试点独立成实现 PR。

## 当前实现

- [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md)
- [`docs/paac-llamaindex-retrieval-adapter-gate.md`](./paac-llamaindex-retrieval-adapter-gate.md)
- [`docs/paac-llamaindex-retrieval-adapter-evidence.md`](./paac-llamaindex-retrieval-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md)
- [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `LlamaIndex retrieval adapter`、`Retrieval gate` 和 `Retrieval evidence`。
3. 打开 [`docs/paac-dify-flowise-provider-adapter-gate.md`](./paac-dify-flowise-provider-adapter-gate.md) 复核上游 provider contract。
4. 再看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 确认 runtime 扩展仍然独立推进。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Default orchestrator | `________` | `docs/paac-llamaindex-retrieval-adapter-gate.md` | 内建 orchestrator 仍是默认路径才算 `pass` |
| Runtime port boundary | `________` | `docs/paac-agent-runtime-port.md` | 运行时边界已固定才算 `pass` |
| Provider boundary | `________` | `docs/paac-dify-flowise-provider-adapter.md` | 上游 provider 边界已固定才算 `pass` |
| Retrieval contract | `________` | `docs/paac-llamaindex-retrieval-adapter.md` | retrieval 边界已说明才算 `pass` |
| Retrieval wiring | `________` | `docs/paac-llamaindex-retrieval-adapter-evidence.md` | 真正接入 wiring 后才填 `pass` |

## 判定口径

- `pass` 只表示 LlamaIndex 已标准化到 retrieval 层。
- `warn` 只表示 retrieval wiring 还没有真正接入。
- `fail` 表示默认路径、runtime 边界或 retrieval contract 不可复核.

## 不做的事

- 不把 LlamaIndex 误写成已经接入生产运行态。
- 不把 retrieval 适配做成核心调度系统。
- 不绕过现有审计与沙箱边界。

## 什么时候继续推进

- 需要保留现有 orchestrator / adapter / gateway 路径作为默认方式时。
- LlamaIndex 只需要作为试点 retrieval contract，而不是替换主流程时。
- 要把 retrieval 试点独立成实现 PR 时。

## 验收模板

- [x] `docs/paac-llamaindex-retrieval-adapter.md` 已说明边界和非目标。
- [x] `docs/paac-llamaindex-retrieval-adapter-gate.md` 已写成可执行门禁。
- [x] `docs/paac-llamaindex-retrieval-adapter-evidence.md` 已挂好证据入口。
- [x] LlamaIndex 试点不影响现有默认路径。
- [x] `/management/paac` 可直接看到 LlamaIndex retrieval 入口。

## 关联

- [`docs/paac-llamaindex-retrieval-adapter-gate.md`](./paac-llamaindex-retrieval-adapter-gate.md)
- [`docs/paac-llamaindex-retrieval-adapter-evidence.md`](./paac-llamaindex-retrieval-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md)
- [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
