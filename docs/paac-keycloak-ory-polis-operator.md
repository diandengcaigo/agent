# PAAC-134 Keycloak / Ory Polis Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-134` 收成一张现场操作手册。
这页只回答三件事：

1. 当前仓库为什么仍然以本地账号、OAuth、mobile auth 和 token 边界为主。
2. 什么时候才需要把认证和授权迁到外部 IAM。
3. 迁移前要先确认哪些登录、授权、角色映射和回滚边界。

## 当前实现

- [`docs/paac-keycloak-ory-polis.md`](./paac-keycloak-ory-polis.md)
- [`docs/paac-keycloak-ory-polis-gate.md`](./paac-keycloak-ory-polis-gate.md)
- [`docs/paac-keycloak-ory-polis-evidence.md`](./paac-keycloak-ory-polis-evidence.md)
- [`src/components/settings-dialog.tsx`](../src/components/settings-dialog.tsx)
- [`src/server/mcp-oauth.ts`](../src/server/mcp-oauth.ts)
- [`src/server/mobile-auth.ts`](../src/server/mobile-auth.ts)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看本地 auth / OAuth / mobile auth 相关入口。
3. 打开 [`docs/paac-keycloak-ory-polis-gate.md`](./paac-keycloak-ory-polis-gate.md) 复核门禁。
4. 打开 [`docs/paac-keycloak-ory-polis-evidence.md`](./paac-keycloak-ory-polis-evidence.md) 复核证据分层。
5. 只要没有外部 IAM 控制面，就继续把状态写成 `warn`。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Local auth boundary | `已收口` | `src/components/settings-dialog.tsx` | 本地认证边界可复核 |
| OAuth / PKCE | `已收口` | `src/server/mcp-oauth.ts` | OAuth / PKCE 可复核 |
| Mobile auth | `已收口` | `src/server/mobile-auth.ts` | mobile token 可复核 |
| External IAM plan | `已收口` | `docs/paac-keycloak-ory-polis.md` | 只代表迁移计划 |
| Unified identity | `未接入` | Keycloak / Ory Polis runtime | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地认证边界可复核。
- `warn` 只表示外部 IAM 还未接入。
- `fail` 表示本地认证边界本身不可复核。

## 不做的事

- 不把本地 OAuth / token 误写成已经接入外部 IAM。
- 不为了未来 IAM 迁移提前引入不必要的身份控制器。
- 不把文档边界写成已完成迁移。

## 什么时候升级到 Keycloak / Ory Polis

- 需要统一用户登录、会话和角色治理。
- 需要多租户、跨产品、跨团队共享统一身份体系。
- 需要把本地 OAuth / token / mobile auth 收束到统一 IdP。

## 验收模板

- [x] `docs/paac-keycloak-ory-polis.md` 已写清边界和非目标。
- [x] `docs/paac-keycloak-ory-polis-gate.md` 已写清门禁与执行顺序。
- [x] `docs/paac-keycloak-ory-polis-evidence.md` 已把本地证据和平台证据分开。
- [x] `/management/paac` 不会把外部 IAM 误写成当前完成项。

## 关联

- [`docs/paac-keycloak-ory-polis.md`](./paac-keycloak-ory-polis.md)
- [`docs/paac-keycloak-ory-polis-gate.md`](./paac-keycloak-ory-polis-gate.md)
- [`docs/paac-keycloak-ory-polis-evidence.md`](./paac-keycloak-ory-polis-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
