# PAAC-164 Dify/Flowise Provider Adapter Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-164` 收成一张现场操作手册。
这页只回答四件事：

1. 当前仓库里 Dify / Flowise 还只是 provider contract 还是已经进入 wiring。
2. 什么时候必须继续保留现有 orchestrator / adapter / gateway 路径作为默认方式。
3. 现场复核时应该先看哪些边界和证据。
4. 什么时候才适合把 provider 试点独立成实现 PR。

## 当前实现

- [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md)
- [`docs/paac-dify-flowise-provider-adapter-gate.md`](./paac-dify-flowise-provider-adapter-gate.md)
- [`docs/paac-dify-flowise-provider-adapter-evidence.md`](./paac-dify-flowise-provider-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md)
- [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Dify/Flowise provider adapter`、`Provider gate` 和 `Provider evidence`。
3. 打开 [`docs/paac-a2a-runtime-gateway-gate.md`](./paac-a2a-runtime-gateway-gate.md) 复核上游 gateway boundary。
4. 再看 [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 确认 runtime 扩展仍然独立推进。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Default orchestrator | `________` | `docs/paac-dify-flowise-provider-adapter-gate.md` | 内建 orchestrator 仍是默认路径才算 `pass` |
| Runtime port boundary | `________` | `docs/paac-agent-runtime-port.md` | 运行时边界已固定才算 `pass` |
| Gateway boundary | `________` | `docs/paac-a2a-runtime-gateway.md` | 外部 gateway 边界已固定才算 `pass` |
| Provider contract | `________` | `docs/paac-dify-flowise-provider-adapter.md` | provider 边界已说明才算 `pass` |
| Provider wiring | `________` | `docs/paac-dify-flowise-provider-adapter-evidence.md` | 真正接入 wiring 后才填 `pass` |

## 判定口径

- `pass` 只表示 Dify / Flowise 已标准化到 provider 层。
- `warn` 只表示 provider wiring 还没有真正接入。
- `fail` 表示默认路径、runtime 边界或 provider contract 不可复核。

## 不做的事

- 不把 Dify / Flowise 误写成已经接入生产运行态。
- 不把 provider 适配做成核心调度系统。
- 不绕过现有审计与沙箱边界。

## 什么时候继续推进

- 需要保留现有 orchestrator / adapter / gateway 路径作为默认方式时。
- Dify / Flowise 只需要作为试点 provider，而不是替换主流程时。
- 要把 provider 试点独立成实现 PR 时。

## 验收模板

- [x] `docs/paac-dify-flowise-provider-adapter.md` 已说明边界和非目标。
- [x] `docs/paac-dify-flowise-provider-adapter-gate.md` 已写成可执行门禁。
- [x] `docs/paac-dify-flowise-provider-adapter-evidence.md` 已挂好证据入口。
- [x] Dify / Flowise 试点不影响现有默认路径。
- [x] `/management/paac` 可直接看到 Dify / Flowise provider 入口。

## 关联

- [`docs/paac-dify-flowise-provider-adapter-gate.md`](./paac-dify-flowise-provider-adapter-gate.md)
- [`docs/paac-dify-flowise-provider-adapter-evidence.md`](./paac-dify-flowise-provider-adapter-evidence.md)
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md)
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md)
- [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md)
- [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md)
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md)
