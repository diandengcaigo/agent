# PAAC Review Console

更新时间：2026-07-03

## 目标

把现有 review cycles 收束成 PAAC 侧的控制台入口，让 review 创建、查看和后续 resolve 路径在 PAAC 控制面里可见。

## 当前覆盖

- review console service: `src/server/paac-review-console.ts`
- review console API: `src/app/api/paac/reviews/route.ts`
- review console 单测: `src/app/api/paac/reviews/route.test.ts`
- resolve 入口: `src/app/api/review-cycles/[id]/resolve/route.ts`

## 输出形状

| 层 | 内容 |
|---|---|
| summary | review cycle 计数、open / completed / rejected / pending 分布 |
| create | 通过 PAAC namespace 创建 review cycle |
| resolve | 仍复用现有 `review-cycles` resolve route |

## 运行方式

```bash
pnpm vitest run src/app/api/paac/reviews/route.test.ts
pnpm typecheck
```

## 现阶段结论

1. 这仍是 review cycles 的控制面封装，不是新的 diff storage 模型。
2. 它先把 PAAC 里的 review 入口统一起来，再看是否需要升级到 run-level git diff review。
