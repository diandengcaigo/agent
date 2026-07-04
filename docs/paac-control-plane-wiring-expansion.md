# PAAC Control Plane Wiring Expansion

更新时间：2026-06-30

## 目标

把 policy / identity / secret / webhook 四个外部控制面方向拆成独立可读的 lane 摘要，避免它们永远只停留在 grouped trial 文档里。

## 当前覆盖

- control-plane wiring expansion：`src/server/paac-control-plane-wiring-expansion.ts`
- summary API：`src/app/api/paac/control-plane-wiring-expansion/route.ts`
- 单测：`src/server/paac-control-plane-wiring-expansion.test.ts`
- grouped trial：`src/server/paac-control-plane-wiring-trial.ts`
- 试点文档：`docs/paac-control-plane-wiring-trial.md`

## 输出形状

| 层 | 内容 |
|---|---|
| policy lane | OpenFGA / OPA 的边界、当前状态和下一步 |
| identity lane | SPIRE 的边界、当前状态和下一步 |
| secret lane | OpenBao / ESO 的边界、当前状态和下一步 |
| webhook lane | APISIX / Svix 的边界、当前状态和下一步 |

## 运行方式

```bash
pnpm vitest run src/server/paac-control-plane-wiring-expansion.test.ts
pnpm typecheck
```

## 现阶段结论

1. 四个 control-plane 方向已经可以按 lane 读取，不必只看 grouped trial。
2. 当前仍然是未来迁移线，不代表外部控制面已接入。
3. 之后如果真的要接入，每个 lane 都能单独继续拆 runtime wiring。
