# PAAC-138 APISIX / Svix Boundary

更新时间：2026-06-28

## 目的

把 webhook / gateway 边界固定下来，明确当前仓库已经有哪些本地 webhook 位点，未来哪些能力才需要上 APISIX / Svix 这类平台层。

## 当前现实

- 当前仓库已经有 `webhook_subscriptions`、`webhook_events`、`/api/webhooks/[name]`、`/api/webhook-subscriptions` 和 `notify-service` 的 webhook 通道。
- 这些本地位点已经能覆盖 webhook 接收、签名校验、事件落库和后续处理。
- 目前没有 APISIX / Svix runtime wiring。

## 决策

1. 继续保留本地 webhook 路由和事件表作为当前默认实现。
2. APISIX / Svix 只作为未来 gateway / webhook platform 选项，不作为当前交付目标。
3. 当前仓库不承诺把所有 webhook / gateway 入口一次性迁移到平台层。

## 可保留的边界

- `webhook_subscriptions.path` 作为本地接入路径。
- `x-webhook-signature` 仍然作为本地 HMAC 校验输入。
- `webhook_events` 继续作为事件证据。
- `notify-service` 的 webhook channel 继续作为本地发送端。

## 需要 gateway / platform 的场景

- 统一跨系统入口路由、限流、认证和审计的场景。
- 需要把多个 webhook source 收束到统一平台入口的场景。
- 需要把 webhook 规则迁移到平台层并保留回滚路径的场景。

## 不做的事情

- 不把当前本地 webhook 路由伪装成已接入 APISIX / Svix。
- 不为了引入平台层破坏现有 webhook 签名、事件落库和处理链路。
- 不把文档边界写成已完成迁移。

## 推荐顺序

1. 保留现有本地 webhook 路由和审计流。
2. 把 gateway 需要的输入和事件格式固定下来。
3. 再评估是否把 APISIX / Svix 接入为独立入口层。
4. 最后才考虑替换本地规则。

## 关联

- [`src/server/webhook-service.ts`](../src/server/webhook-service.ts)
- [`src/app/api/webhooks/[name]/route.ts`](../src/app/api/webhooks/[name]/route.ts)
- [`src/app/api/webhook-subscriptions/route.ts`](../src/app/api/webhook-subscriptions/route.ts)
- [`docs/paac-apisix-svix-operator.md`](./paac-apisix-svix-operator.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
