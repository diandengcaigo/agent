# PAAC APISIX / Svix Gate

更新时间：2026-06-28

## 目的

把 `PAAC-138` 收成一张门禁页，明确当前仓库已经具备哪些本地 webhook 边界，以及什么时候才需要把入口交给 APISIX / Svix。

## 当前状态

- 本地 webhook 路由已存在。
- webhook subscription CRUD 已存在。
- webhook signature 校验和 event 落库已存在。
- APISIX / Svix runtime wiring 尚未接入。
- `/api/paac/apisix-svix-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已有 APISIX / Svix gate 面板。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Webhook route | 本地接收路由可复核 | `pass` |
| Subscription CRUD | 路径 / secret / agent 绑定可复核 | `pass` |
| Signature check | HMAC 校验可复核 | `pass` |
| Event evidence | webhook_events 可复核 | `pass` |
| Gateway wiring | APISIX / Svix wiring 存在 | `warn` |

## 执行顺序

1. 查看 [`docs/paac-apisix-svix.md`](./paac-apisix-svix.md)。
2. 查看 [`docs/paac-apisix-svix-operator.md`](./paac-apisix-svix-operator.md)。
3. 打开 [`/management/paac`](/management/paac) 复核 webhook / notification / control surface。
4. 查看 [`src/server/webhook-service.ts`](../src/server/webhook-service.ts)。
5. 如果需要集中入口层，再把 APISIX / Svix 作为下一阶段选项。

## 记录规则

- `warn` 表示还没有 APISIX / Svix runtime wiring。
- `pass` 只表示本地 webhook 边界可复核，不代表平台层已上线。
- 任何跨系统入口，都要先保留证据和可回滚路径。

## 验收模板

- [x] `docs/paac-apisix-svix.md` 已写清边界和非目标。
- [x] `docs/paac-apisix-svix-operator.md` 已写成现场操作手册。
- [x] `docs/paac-apisix-svix-gate.md` 可作为操作手册。
- [x] `/management/paac` 能看见 webhook / notification 入口。
- [x] `/api/paac/apisix-svix-gate` 可返回 gate JSON。
- [x] APISIX / Svix wiring 未接入时，门禁状态明确显示 `warn`。

## 关联

- [`docs/paac-apisix-svix.md`](./paac-apisix-svix.md)
- [`src/server/webhook-service.ts`](../src/server/webhook-service.ts)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
