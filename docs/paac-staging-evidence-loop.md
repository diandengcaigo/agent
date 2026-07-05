# PAAC Staging Evidence Loop

更新时间：2026-06-30

## 目标

把外部 staging / 灰度验证前后的证据收集、回写和归档过程拆成独立入口，避免 staging 结果和日常开发证据混在一起。

## 当前覆盖

- staging evidence loop：`src/server/paac-staging-evidence-loop.ts`
- 项目级 API：`src/app/api/projects/[id]/staging-evidence-loop/route.ts`
- 单测：`src/server/paac-staging-evidence-loop.test.ts`
- 上游 qualification service：`src/server/paac-qualification-service.ts`
- 上游 staging runbook：`docs/runbooks/paac-e3-staging-acceptance.md`
- 上游 checklist：`docs/runbooks/paac-e3-staging-checklist.md`
- 证据中枢：`docs/paac-control-evidence.md`

## 输出形状

| 层 | 内容 |
|---|---|
| preflight | staging URL、release ID、build ID、deployment profile |
| evidence bundle | 资格认定、provider smoke 与 staging runbook 的证据收口 |
| record template | 可直接复制到 checklist 或 release note 的字段列表 |

## 运行方式

```bash
pnpm vitest run src/server/paac-staging-evidence-loop.test.ts
pnpm typecheck
```

## 现阶段结论

1. staging evidence loop 已经可以单独消费，不必再从 release run 里拼接。
2. 它仍依赖资格认定结果，说明 staging 证据不是脱离基线检查的空壳入口。
3. 真正的外部执行和回写仍需要在 staging 环境里完成，这个服务只负责把证据口径固定住。
