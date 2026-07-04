# PAAC Tenant Context

更新时间：2026-06-28

## 目标

把当前仓库里的“当前项目是谁、这个项目如何继续执行、这个上下文怎么一路传下去”收束成一套可以检查的 tenant context 基线，作为 `PAAC-121 Tenant Context` 的落地结果。

## 当前覆盖

- 项目身份与 ownership：`src/db/schema.ts`、`src/server/project-service.ts`
- 运行时上下文传播：`src/server/paac-enterprise-acceptance.ts`、`src/server/paac-delivery-dossier.ts`、`src/server/paac-release-run.ts`
- 操作台上的 active project 选择：`src/app/management/page.tsx`、`src/app/management/paac/page.tsx`
- 主控制台和证据链：`src/app/management/paac/page.tsx`、`docs/paac-control-evidence.md`、`docs/paac-diff-ledger.md`
- 相关隔离基线：`docs/paac-tenant-isolation-suite.md`
- Tenant context 摘要 API：`src/app/api/paac/tenant-context/route.ts`

## 测试矩阵

| 检查项 | 预期 |
|---|---|
| Identity fields | `ownerId`、`autonomyLevel`、`primaryConversationId` 等 tenant 相关字段在模型层保持显式。 |
| Runtime propagation | enterprise acceptance、delivery dossier 和 release run 都围绕同一个 `projectId` 继续。 |
| Management surface | `/management` 和 `/management/paac` 都能选定 active project。 |
| Documentation trail | 主操作手册和证据中枢都能回到这条 tenant context 基线。 |

## 运行方式

```bash
pnpm test src/server/tenant-context.test.ts src/server/tenant-isolation-suite.test.ts
pnpm typecheck
pnpm lint
```

## 验收口径

1. Tenant context 不是隐含状态，而是能从 schema、服务和控制面直接读出来。
2. Project / release / dossier / acceptance 继续共用同一个上下文锚点。
3. 操作台和文档能把当前上下文完整串起来。
4. 后续如果要引入更完整的 tenant middleware，可以在这层基线之上扩展。
