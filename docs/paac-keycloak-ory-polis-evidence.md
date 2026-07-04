# PAAC-134 Keycloak / Ory Polis Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-134` 的 IAM 证据单独收口，区分当前本地认证边界和未来统一 IAM 的外部证据。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Local auth boundary | 本地认证边界可复核 | `pass` |
| OAuth / PKCE | MCP / browser OAuth 可复核 | `pass` |
| Mobile auth | mobile token 可复核 | `pass` |
| External IAM plan | 外部 IAM 迁移计划 | `warn` |
| Unified identity | 统一身份运行证据 | `warn` |

## 可点击证据

- [`src/components/settings-dialog.tsx`](../src/components/settings-dialog.tsx)
- [`src/server/mcp-oauth.ts`](../src/server/mcp-oauth.ts)
- [`src/server/mobile-auth.ts`](../src/server/mobile-auth.ts)
- [`src/app/api/mcp-servers/[id]/oauth/start/route.ts`](../src/app/api/mcp-servers/[id]/oauth/start/route.ts)
- [`src/app/api/mcp-servers/oauth/callback/route.ts`](../src/app/api/mcp-servers/oauth/callback/route.ts)
- [`docs/paac-keycloak-ory-polis.md`](./paac-keycloak-ory-polis.md)
- [`docs/paac-keycloak-ory-polis-operator.md`](./paac-keycloak-ory-polis-operator.md)
- [`docs/paac-keycloak-ory-polis-gate.md`](./paac-keycloak-ory-polis-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 查看本地 auth / OAuth / mobile auth 入口。
3. 打开 [`docs/paac-keycloak-ory-polis-gate.md`](./paac-keycloak-ory-polis-gate.md)。
4. 如果未来引入外部 IAM，再补统一身份证据。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Local auth boundary | `pass` | `已收口` |
| OAuth / PKCE | `pass` | `已收口` |
| Mobile auth | `pass` | `已收口` |
| External IAM plan | `pass` | `已收口` |
| Unified identity | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地认证边界可复核。
- `warn` 只表示外部 IAM 还未接入。
- 任何没有证据入口的 IAM 说明，都不算完成。
