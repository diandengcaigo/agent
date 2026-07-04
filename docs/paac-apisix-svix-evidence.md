# PAAC-138 APISIX / Svix Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-138` 的 webhook / gateway 证据单独收口，区分本地可复核的 webhook 路由与未来的平台级入口层。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Webhook route | `/api/webhooks/[name]` 可复核 | `pass` |
| Subscription CRUD | `webhook_subscriptions` 可复核 | `pass` |
| Signature check | HMAC 校验可复核 | `pass` |
| Event evidence | `webhook_events` 可复核 | `pass` |
| Gateway wiring | APISIX / Svix runtime wiring | `warn` |

## 可点击证据

- [`src/server/webhook-service.ts`](../src/server/webhook-service.ts)
- [`src/app/api/webhooks/[name]/route.ts`](../src/app/api/webhooks/[name]/route.ts)
- [`src/app/api/webhook-subscriptions/route.ts`](../src/app/api/webhook-subscriptions/route.ts)
- [`docs/paac-apisix-svix.md`](./paac-apisix-svix.md)
- [`docs/paac-apisix-svix-operator.md`](./paac-apisix-svix-operator.md)
- [`docs/paac-apisix-svix-gate.md`](./paac-apisix-svix-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 webhook / notification 入口。
3. 打开 [`docs/paac-apisix-svix-gate.md`](./paac-apisix-svix-gate.md) 复核门禁。
4. 打开 [`src/server/webhook-service.ts`](../src/server/webhook-service.ts) 看签名和事件落库。
5. 如果以后引入 APISIX / Svix，再补平台级 evidence。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Webhook route | `pass` | `已收口` |
| Subscription CRUD | `pass` | `已收口` |
| Signature check | `pass` | `已收口` |
| Event evidence | `pass` | `已收口` |
| Gateway wiring | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地 webhook 入口可复核。
- `warn` 只表示平台级 gateway 还没接入。
- 任何没有证据入口的 gateway 说明，都不算完成。
