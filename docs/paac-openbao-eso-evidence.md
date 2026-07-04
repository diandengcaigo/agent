# PAAC-135 OpenBao / ESO Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-135` 的 secret 平台证据单独收口，区分当前本地 secret 边界和未来动态 secret 平台的外部证据。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Local secret boundary | 本地 secret 边界可复核 | `pass` |
| API key / OAuth secret | API key / OAuth secret 可复核 | `pass` |
| Webhook secret | webhook secret 可复核 | `pass` |
| Secret platform plan | 动态 secret 平台计划 | `warn` |
| Dynamic secret runtime | 动态 secret 运行证据 | `warn` |

## 可点击证据

- [`src/components/settings-dialog.tsx`](../src/components/settings-dialog.tsx)
- [`src/server/mcp-oauth.ts`](../src/server/mcp-oauth.ts)
- [`src/server/webhook-service.ts`](../src/server/webhook-service.ts)
- [`docs/paac-openbao-eso.md`](./paac-openbao-eso.md)
- [`docs/paac-openbao-eso-operator.md`](./paac-openbao-eso-operator.md)
- [`docs/paac-openbao-eso-gate.md`](./paac-openbao-eso-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 查看本地 OAuth / webhook / settings 相关入口。
3. 打开 [`docs/paac-openbao-eso-gate.md`](./paac-openbao-eso-gate.md)。
4. 如果未来引入动态 secret，再补平台证据。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Local secret boundary | `pass` | `已收口` |
| API key / OAuth secret | `pass` | `已收口` |
| Webhook secret | `pass` | `已收口` |
| Secret platform plan | `pass` | `已收口` |
| Dynamic secret runtime | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地 secret 边界可复核。
- `warn` 只表示 OpenBao / ESO 还未接入。
- 任何没有证据入口的 secret 平台说明，都不算完成。
