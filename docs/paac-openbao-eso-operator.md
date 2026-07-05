# PAAC-135 OpenBao / ESO Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-135` 收成一张现场操作手册。
这页只回答三件事：

1. 当前仓库为什么仍然以本地配置、DB 和环境变量边界为主。
2. 什么时候才需要把 secret 管理迁到动态 secret 平台。
3. 迁移前要先确认哪些轮换、分发和回滚边界。

## 当前实现

- [`docs/paac-openbao-eso.md`](./paac-openbao-eso.md)
- [`docs/paac-openbao-eso-gate.md`](./paac-openbao-eso-gate.md)
- [`docs/paac-openbao-eso-evidence.md`](./paac-openbao-eso-evidence.md)
- [`src/components/settings-dialog.tsx`](../src/components/settings-dialog.tsx)
- [`src/server/mcp-oauth.ts`](../src/server/mcp-oauth.ts)
- [`src/server/webhook-service.ts`](../src/server/webhook-service.ts)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看本地 OAuth / webhook / settings 相关入口。
3. 打开 [`docs/paac-openbao-eso-gate.md`](./paac-openbao-eso-gate.md) 复核门禁。
4. 打开 [`docs/paac-openbao-eso-evidence.md`](./paac-openbao-eso-evidence.md) 复核证据分层。
5. 只要没有动态 secret 平台，就继续把状态写成 `warn`。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Local secret boundary | `已收口` | `src/components/settings-dialog.tsx` | 本地 secret 边界可复核 |
| API key / OAuth secret | `已收口` | `src/server/mcp-oauth.ts` | 配置项可复核 |
| Webhook secret | `已收口` | `src/server/webhook-service.ts` | webhook secret 可复核 |
| Secret platform plan | `已收口` | `docs/paac-openbao-eso.md` | 只代表迁移计划 |
| Dynamic secret runtime | `未接入` | OpenBao / ESO runtime | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地 secret 边界可复核。
- `warn` 只表示 OpenBao / ESO 还未接入。
- `fail` 表示本地 secret 边界本身不可复核。

## 不做的事

- 不把本地 secret 存储误写成已经接入 OpenBao / ESO。
- 不为了未来 secret 平台迁移提前引入不必要的控制器依赖。
- 不把文档边界写成已完成迁移。

## 什么时候升级到 OpenBao / ESO

- 需要统一轮换和分发 API key / webhook secret。
- 需要动态注入短期 secret。
- 需要把 secret 审计从本地配置扩展到平台级控制。

## 验收模板

- [x] `docs/paac-openbao-eso.md` 已写清边界和非目标。
- [x] `docs/paac-openbao-eso-gate.md` 已写清门禁与执行顺序。
- [x] `docs/paac-openbao-eso-evidence.md` 已把本地证据和平台证据分开。
- [x] `/management/paac` 不会把动态 secret 平台误写成当前完成项。

## 关联

- [`docs/paac-openbao-eso.md`](./paac-openbao-eso.md)
- [`docs/paac-openbao-eso-gate.md`](./paac-openbao-eso-gate.md)
- [`docs/paac-openbao-eso-evidence.md`](./paac-openbao-eso-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
