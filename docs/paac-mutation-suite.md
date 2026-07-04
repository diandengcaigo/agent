# PAAC Mutation Suite

更新时间：2026-06-29

## 目的

把关键控制点的错误变体显式化，验证现有测试和证据包能够拦住这些变体。

## 覆盖的 mutation 方向

- 注意力预算阈值被放宽，critical 不再触发。
- capability router 忽略能力缺口，继续走主 adapter。
- workload identity replay 检查被移除，第二次验签仍然通过。
- service catalog binding 校验被放宽，版本或兼容窗口不一致仍显示 READY。

## 证据入口

- [`src/server/mutation-suite.test.ts`](../src/server/mutation-suite.test.ts)
- [`src/server/counterexample-suite.test.ts`](../src/server/counterexample-suite.test.ts)
- [`src/server/service-catalog-service.test.ts`](../src/server/service-catalog-service.test.ts)
- [`src/server/workload-identity-service.test.ts`](../src/server/workload-identity-service.test.ts)

## 验收口径

- 每个 mutation 都要对应一个已实现控制点。
- mutation suite 不是生产代码，不参与运行时逻辑。
- mutation suite 只验证“如果控制点被改坏，现有证据能不能拦住”。

