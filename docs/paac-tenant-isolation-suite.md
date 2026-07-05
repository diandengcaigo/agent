# PAAC Tenant Isolation Suite

更新时间：2026-06-28

## 目标

把当前仓库已经存在的租户隔离边界收束成一套可运行、可查看、可复核的基线，作为 `PAAC-144 Tenant Isolation Suite` 的落地结果。

## 当前覆盖

- 项目级数据隔离：`src/db/schema.ts`
- 项目服务层隔离：`src/server/paac-task-service.ts`、`src/server/paac-event-service.ts`、`src/server/paac-approval-service.ts`、`src/server/project-memory-service.ts`
- workspace effective cwd 与 allowlist：`src/server/workspace-utils.ts`
- Agent workspace allowlist 载入：`src/server/agent-workspace-policy.ts`
- agent 配置中的 `workspacePathAllowlist`：`src/shared/agent-config.ts`
- 文件与 shell 工具的 allowlist 入口：`src/server/tools/fs-read.ts`、`src/server/tools/fs-write.ts`、`src/server/tools/fs-list.ts`、`src/server/tools/bash.ts`、`src/server/tools/deploy-workspace.ts`
- 说明文档：`docs/security/agent-permission-isolation.md`
- 操作台和证据入口：`src/app/management/paac/page.tsx`、`docs/paac-control-evidence.md`、`docs/paac-diff-ledger.md`
- 套件摘要 API：`src/app/api/paac/tenant-isolation-suite/route.ts`

## 测试矩阵

| 检查项 | 预期 |
|---|---|
| Project scoped data | `projectId` 贯穿项目任务、事件、审批、memory 和 retro 记录，避免跨项目串读。 |
| Workspace boundary | `fs_read`、`fs_write`、`fs_list`、`bash` 和 `deploy_workspace` 都在 effective cwd / allowlist 内执行。 |
| Agent boundary | `workspacePathAllowlist`、`toolNames` 和 agent 说明文档把权限边界固定住。 |
| Control surface | `/management/paac`、推进首页和证据中枢都能找到这套基线。 |

## 运行方式

```bash
pnpm test src/server/tenant-isolation-suite.test.ts src/server/workspace-utils.test.ts src/shared/agent-config.test.ts
pnpm typecheck
pnpm lint
```

## 验收口径

1. 租户隔离不是抽象口号，而是项目、workspace 和 agent 三层边界同时可见。
2. 关键边界有单测和摘要 API。
3. 控制台、推进首页和证据中枢都能直接点到。
4. 后续如果要引入真正的多租户中间件，再在这套基线之上扩展，不重做当前收口。
