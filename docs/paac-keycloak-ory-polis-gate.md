# PAAC-134 Keycloak / Ory Polis Gate

更新时间：2026-06-28

## 目的

把 `PAAC-134` 的外部 IAM 诉求收束成一张门禁页，明确当前仓库还没有 Keycloak / Ory Polis，也不应把本地 OAuth / token 写成统一 IAM 完成。

## 当前状态

- 本地 OAuth / token 边界已存在。
- Mobile auth 边界已存在。
- 外部 IAM 控制器未接入。
- 统一身份与授权迁移尚未开始。
- `/api/paac/keycloak-ory-polis-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已有 Keycloak / Ory Polis gate 面板。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Local auth boundary | 本地认证边界可复核 | `pass` |
| OAuth flow | OAuth / PKCE 可复核 | `pass` |
| Mobile auth | mobile token 可复核 | `pass` |
| External IAM controller | Keycloak / Ory Polis 存在 | `warn` |
| Unified identity plan | 迁移计划已文档化 | `warn` |

## 执行顺序

1. 先确认当前仓库仍以本地认证边界为主。
2. 再查看 [`docs/paac-keycloak-ory-polis.md`](./paac-keycloak-ory-polis.md) 和 [`docs/paac-keycloak-ory-polis-operator.md`](./paac-keycloak-ory-polis-operator.md)。
3. 如果未来要上外部 IAM，再补 controller / realm / policy / migration。

## 记录规则

- `pass` 只表示本地认证边界可复核。
- `warn` 只表示外部 IAM 还没进入当前交付形态。

## 验收模板

- [x] `docs/paac-keycloak-ory-polis.md` 已写清边界和非目标。
- [x] `docs/paac-keycloak-ory-polis-operator.md` 已写成现场操作手册。
- [x] `docs/paac-keycloak-ory-polis-gate.md` 可作为操作手册。
- [x] `/api/paac/keycloak-ory-polis-gate` 可返回 gate JSON。
- [x] `/management/paac` 或推进首页不会把外部 IAM 误写成当前完成项。

## 关联

- [`docs/paac-keycloak-ory-polis.md`](./paac-keycloak-ory-polis.md)
- [`docs/paac-keycloak-ory-polis-operator.md`](./paac-keycloak-ory-polis-operator.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
