# PAAC E3 Staging Acceptance Runbook

更新时间：2026-06-28

## 目的

把外部 E3 staging 的验收动作收束成一份可执行手册：按固定顺序跑企业验收、交付 dossier、provider smoke，并把结果回写到统一证据中枢。

## 操作入口

| 动作 | 入口 | 说明 |
|---|---|---|
| 运行验收 | [`/management/paac`](/management/paac) | 在目标 staging 上执行企业验收和 dossier。 |
| 记录结果 | [`docs/runbooks/paac-e3-staging-checklist.md`](./paac-e3-staging-checklist.md) | 逐项填写 staging 结果。 |
| 复核证据 | [`docs/paac-control-evidence.md`](../paac-control-evidence.md) | 回看验收、支持包和冻结入口。 |
| 复核发布 | [`docs/runbooks/paac-release-gate.md`](./paac-release-gate.md) | 确认发布门禁没有回退。 |

## 这份手册的边界

- 这是 staging 执行手册，不是“已正式发布”的证明。
- 任何没有真实跑过的结果都只能留在 checklist 里，不要写成完成。
- 外部环境缺凭据、缺 URL、缺镜像时，要明确记录 blocker。

## 前置条件

- 已有可访问的 staging URL。
- 已有 staging 版部署或镜像版本号。
- staging 环境已配置对应 provider / API key。
- [`docs/runbooks/index.md`](./index.md) 中的核心 runbook 已完成。

## 必需变量

```powershell
$env:AGENTHUB_STAGING_URL="https://staging.example.com"
$env:AGENTHUB_STAGING_RELEASE_ID="v6.1"
$env:AGENTHUB_REAL_SMOKE_PROVIDER="openai-compatible"
$env:AGENTHUB_REAL_SMOKE_MODEL="your-model-id"
$env:AGENTHUB_REAL_SMOKE_API_KEY="your-provider-key"
$env:AGENTHUB_REAL_SMOKE_BASE_URL="https://provider.example/v1"
```

## 执行顺序

1. 打开 staging 站点并确认 `/api/platform` 返回 200。
2. 在 staging 的 `/management/paac` 运行企业验收。
3. 在同一页面运行 delivery dossier。
4. 复核 [`docs/runbooks/paac-release-gate.md`](./paac-release-gate.md) 的发布门禁。
5. 如有 provider 凭据，运行 gated provider smoke。
6. 记录验收、dossier、provider smoke 的结果与失败项。
7. 把填写结果同步到 [`docs/runbooks/paac-e3-staging-checklist.md`](./paac-e3-staging-checklist.md)。
8. 对照 [`docs/paac-control-evidence.md`](../paac-control-evidence.md) 归档证据入口。

## 预期结果

- staging 的 acceptance 与 dossier 均可跑通或给出可解释 blocker。
- provider smoke 有明确配置状态和结果。
- 结果可以回写到 release summary、support pack 和冻结基线。

## 记录要求

- 每个 check 至少写清 `pass / warn / fail / n/a` 其中之一。
- 每个失败项都要附带 blocker 或下一步动作。
- 每个通过项都要留一个可点击证据入口或命令结果。
- 如果 staging 里只完成了部分步骤，仍然要保存 checklist，不能只在聊天里口头说明。

## 复核内容

- [`docs/paac-control-evidence.md`](../paac-control-evidence.md)
- [`docs/paac-support-pack.md`](../paac-support-pack.md)
- [`docs/paac-freeze-baseline.md`](../paac-freeze-baseline.md)
- [`docs/validation/native-multi-agent-v1-acceptance.md`](../validation/native-multi-agent-v1-acceptance.md)
- [`docs/validation/native-multi-agent-v1-release-summary.md`](../validation/native-multi-agent-v1-release-summary.md)
