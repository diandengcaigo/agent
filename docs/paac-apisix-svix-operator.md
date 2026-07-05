# PAAC-138 APISIX / Svix Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-138` 收成一张现场操作手册。
这页只回答两个问题：

1. 现在仓库里可复核的 webhook 边界是什么。
2. 什么时候才需要把入口升级到 APISIX / Svix。

## 当前实现

- [`src/server/webhook-service.ts`](../src/server/webhook-service.ts)
- [`src/app/api/webhooks/[name]/route.ts`](../src/app/api/webhooks/[name]/route.ts)
- [`src/app/api/webhook-subscriptions/route.ts`](../src/app/api/webhook-subscriptions/route.ts)
- [`docs/paac-apisix-svix.md`](./paac-apisix-svix.md)
- [`docs/paac-apisix-svix-gate.md`](./paac-apisix-svix-gate.md)
- [`docs/paac-apisix-svix-evidence.md`](./paac-apisix-svix-evidence.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 先看 `APISIX / Svix` 的边界、门禁和证据入口。
3. 再打开 [`docs/paac-apisix-svix-gate.md`](./paac-apisix-svix-gate.md) 看当前是否仍是 `warn`。
4. 最后打开 [`src/server/webhook-service.ts`](../src/server/webhook-service.ts) 复核签名、订阅和事件落库。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Webhook route | `已收口` | `/api/webhooks/[name]` | 本地接收路径可复核 |
| Subscription CRUD | `已收口` | `/api/webhook-subscriptions` | 路径 / secret / agent 绑定可复核 |
| Signature check | `已收口` | `x-webhook-signature` | HMAC 校验可复核 |
| Event evidence | `已收口` | `webhook_events` | 事件落库可复核 |
| Gateway wiring | `未接入` | APISIX / Svix runtime | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地 webhook 路由、签名和证据链可复核。
- `warn` 只表示平台级 gateway 还没有接入。
- `fail` 表示本地路由、订阅、签名或事件落库有一项不可复核。

## 什么时候升级到 APISIX / Svix

- 需要统一多个系统的入口、限流、认证或审计。
- 需要把 webhook source 收束到一个平台入口。
- 需要保留本地 webhook 路由，同时增加回滚路径。

## 不做的事

- 不把本地 webhook 路由写成“已经接入平台网关”。
- 不为了引入 APISIX / Svix 破坏现有签名和事件落库链路。
- 不把 gateway 设想写成已完成迁移。

## 验收模板

- [x] `/management/paac` 能直接跳到 APISIX / Svix 的边界、门禁和证据页。
- [x] 本地 webhook route、subscription CRUD、signature check、event evidence 都能复核。
- [x] `warn` / `pass` 语义没有和平台级接入状态混淆。
- [x] 没有 APISIX / Svix wiring 时，文档仍明确写成 `warn`。

## 关联

- [`docs/paac-apisix-svix.md`](./paac-apisix-svix.md)
- [`docs/paac-apisix-svix-gate.md`](./paac-apisix-svix-gate.md)
- [`docs/paac-apisix-svix-evidence.md`](./paac-apisix-svix-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
