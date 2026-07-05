# PAAC Qualification Service

更新时间：2026-06-30

## 目标

把现有企业验收、交付 dossier 和 provider smoke 组合成一层独立的资格认定入口，方便把“能不能进入下一阶段”从单一页面拆成可消费的 runner、evidence bundle 和 qualification status。

## 当前覆盖

- 资格认定服务：`src/server/paac-qualification-service.ts`
- 项目级 API：`src/app/api/projects/[id]/qualification-service/route.ts`
- 单测：`src/server/paac-qualification-service.test.ts`
- 上游 acceptance：`src/server/paac-enterprise-acceptance.ts`
- 上游 dossier：`src/server/paac-delivery-dossier.ts`
- 上游 provider smoke matrix：`src/server/provider-smoke-matrix.ts`

## 输出形状

| 层 | 内容 |
|---|---|
| runner | `acceptanceRun` + `dossierRun` |
| evidence bundle | `evidenceBundle` 数组，保留上游信号和 matrix 证据 |
| qualification status | `qualified`、`status`、`current` 和 `summary` |
| provider lanes | `providerSmokeMatrix.rows`，把 Codex / Claude Code 作为 explicit follow-up lanes |

## 运行方式

```bash
pnpm vitest run src/server/paac-qualification-service.test.ts
pnpm typecheck
```

## 现阶段结论

1. 资格认定已经从 release run 中单独拆出来，能单独读到结果。
2. 目前它仍然依赖企业验收和交付 dossier 作为核心输入。
3. provider smoke matrix 作为独立证据层进入了输出，且未配置环境变量时会明确提示这是外部 readiness gate。
