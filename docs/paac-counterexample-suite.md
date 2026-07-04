# PAAC Counterexample Suite

更新时间：2026-06-29

## 目的

把关键负例统一收束成一组可重复验证的证据，避免“只有 happy path，没有反例”的验收盲区。

## 已覆盖的反例

- 注意力预算堆叠后应升级为 critical。
- capability router 在能力缺口或预算耗尽时应 fallback。
- workload identity envelope 不能被重放。
- service catalog binding 在版本 / 兼容窗口不一致时应进入 blocked。

## 证据入口

- [`src/components/attention-budget.test.ts`](../src/components/attention-budget.test.ts)
- [`src/server/adapters/registry.test.ts`](../src/server/adapters/registry.test.ts)
- [`src/server/workload-identity-service.test.ts`](../src/server/workload-identity-service.test.ts)
- [`src/server/service-catalog-service.test.ts`](../src/server/service-catalog-service.test.ts)

## 验收口径

- 反例测试必须与正例测试分开可读。
- 每个反例都要明确对应一个已实现的控制点。
- 新增对外 contract 时，优先补反例再补展示。

