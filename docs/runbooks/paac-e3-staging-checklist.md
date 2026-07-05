# PAAC E3 Staging Checklist

更新时间：2026-06-28

## 用法

这是一份可直接填写的 staging 记录模板。先按 [`paac-e3-staging-acceptance.md`](./paac-e3-staging-acceptance.md) 的顺序执行，再把每一步的结果回填到这里。

## 现场顺序

1. 先填基本信息，再执行 staging。
2. 先跑预检，再跑企业验收。
3. 再跑交付 dossier。
4. 最后决定 provider smoke 是 `pass`、`n/a` 还是 `blocked`。

## 结果规则

- `pass` = 已执行且证据可回溯。
- `partial` = 已执行一部分，但仍有 blocker。
- `fail` = 已执行但结果不通过。
- `blocked` = 当前条件不足，无法继续执行。
- `n/a` = 当前阶段不适用，但原因要写清楚。

## 基本信息

| 项目 | 值 |
|---|---|
| Staging URL | `________________` |
| Release ID | `________________` |
| Deployment profile | `team / enterprise / regulated` |
| Runner | `________________` |
| Date | `________________` |
| Commit / build | `________________` |
| Provider smoke mode | `with key / skipped / blocked` |

## 执行摘要

先在这里写最终结论，再回填下面的逐项记录。

| 项目 | 结果 | 说明 |
|---|---|---|
| Overall | `pass / partial / fail` | `________________` |
| 主要 blocker | `________________` | `________________` |
| 后续动作 | `________________` | `________________` |

## 预检

| 检查项 | 结果 | Evidence | 备注 |
|---|---|---|---|
| Staging 站点可访问 | `pass / fail` | `________________` | `________________` |
| `/api/platform` 返回 200 | `pass / fail` | `________________` | `________________` |
| `/management/paac` 可打开 | `pass / fail` | `________________` | `________________` |
| `docs/runbooks/index.md` 可访问 | `pass / fail` | `________________` | `________________` |
| `docs/paac-control-evidence.md` 可访问 | `pass / fail` | `________________` | `________________` |
| `docs/paac-freeze-baseline.md` 可访问 | `pass / fail` | `________________` | `________________` |

## 企业验收

按 `/management/paac` 的顺序执行，不要跳项。

| 检查项 | 结果 | Evidence | 备注 |
|---|---|---|---|
| 选择目标项目后 `Run acceptance` 成功 | `pass / fail / blocked` | `________________` | `________________` |
| Acceptance summary 可读 | `pass / fail / blocked` | `________________` | `________________` |
| 每条 check 的 evidence 可回溯 | `pass / fail / blocked` | `________________` | `________________` |
| blocker 说明明确 | `pass / fail / blocked` | `________________` | `________________` |

## 交付 dossier

| 检查项 | 结果 | Evidence | 备注 |
|---|---|---|---|
| `Run dossier` 成功 | `pass / fail / blocked` | `________________` | `________________` |
| Dossier summary 可读 | `pass / fail / blocked` | `________________` | `________________` |
| 支持包 / 冻结 / 合规相关检查可回溯 | `pass / fail / blocked` | `________________` | `________________` |

## Provider Smoke

如果没有凭据，就明确写 `n/a` 或 `blocked`，不要空着。

| 检查项 | 结果 | Evidence | 备注 |
|---|---|---|---|
| `pnpm validation:provider-smoke:check` 返回可解释状态 | `pass / fail / blocked` | `________________` | `________________` |
| 有凭据时 gated smoke 通过 | `pass / fail / n/a` | `________________` | `________________` |
| 无凭据时跳过原因明确 | `pass / fail / n/a` | `________________` | `________________` |

## Runbook / Evidence

| 检查项 | 结果 | Evidence | 备注 |
|---|---|---|---|
| 结果同步回 [`docs/paac-control-evidence.md`](../paac-control-evidence.md) | `pass / fail / blocked` | `________________` | `________________` |
| 结果同步回 [`docs/paac-support-pack.md`](../paac-support-pack.md) | `pass / fail / blocked` | `________________` | `________________` |
| 结果同步回 [`docs/paac-freeze-baseline.md`](../paac-freeze-baseline.md) | `pass / fail / blocked` | `________________` | `________________` |

## 记录块

这部分适合直接复制到 ticket、release note 或会议纪要里。

### 现场说明

```text
________________
```

### 失败项清单

```text
________________
```

### 后续动作

```text
________________
```

## 归档原则

- 不要把“有计划”写成“已完成”。
- 不要把“跳过”写成“通过”。
- 每个 blocker 都要能对应到可执行的下一步。
