# PAAC Provider Smoke Matrix

更新时间：2026-06-30

> 这份文档把 provider smoke 从单一 readiness 检查扩成覆盖矩阵。
>
> 目前正式可运行的仍是三条直接 provider smoke 线。其余两条是 runtime-specific follow-up lanes，用来在后续新增 provider drift、adapter drift 或 runtime-specific drift 时单独加证据。

## 当前覆盖

| Lane | 当前状态 | 说明 |
|---|---|---|
| OpenAI direct smoke | pass | 当前 readiness gate 的直接线路之一。 |
| OpenAI-compatible smoke | pass | 兼容后端和漂移复核的直接线路之一。 |
| Anthropic smoke | pass | Claude / Anthropic 直连线路之一。 |

## 继续扩展的 lanes

| Lane | 当前状态 | 为什么要单独保留 |
|---|---|---|
| Codex lane | warn | Codex 走独立 runtime 路径，若要看 Responses-specific drift，需要单独 lane。 |
| Claude Code lane | warn | Claude Code runtime-specific 行为需要和泛 Anthropic smoke 分开看。 |

## 入口

- [`/api/paac/provider-smoke-matrix`](/api/paac/provider-smoke-matrix)
- [`/api/paac/runtime-wiring-trial`](/api/paac/runtime-wiring-trial)
- [`docs/runbooks/paac-provider-smoke.md`](./runbooks/paac-provider-smoke.md)
- [`docs/runbooks/real-agent-smoke.md`](./runbooks/real-agent-smoke.md)

## 结束条件

- 三条直接 provider smoke 线持续可跑。
- 需要 runtime-specific 证据时，能单独加 Codex / Claude Code lane。
- 未配置 env 时要明确说是外部 readiness gate，不要误报成代码故障。
