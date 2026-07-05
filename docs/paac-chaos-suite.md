# PAAC Chaos Suite

更新时间：2026-06-28

## 目标

把当前仓库的故障响应、abort 传播、超时处理、cleanup 和恢复文档收束成一套可运行、可复核的 chaos baseline，作为 `PAAC-148 Chaos Suite` 的落地基线。

## 当前覆盖

- run abort 入口：`src/app/api/runs/[id]/abort/route.ts`
- run abort 传播：`src/server/agent-runner.ts`
- pending 写入 abort 清理：`src/server/pending-writes.ts`
- pending MCP 审批 abort 清理：`src/server/pending-mcp-tool-approvals.ts`
- shell 超时与进程树关闭：`src/server/tools/bash.ts`
- FDS 超时与中止：`src/server/tools/fds-sim.ts`
- recovery / cleanup runbook：`docs/runbooks/paac-validation-cleanup.md`
- release gate / smoke runbook：`docs/runbooks/paac-release-gate.md`、`docs/runbooks/real-agent-smoke.md`

## 混沌矩阵

| 检查项 | 预期 |
|---|---|
| Abort cascade | 父 run abort 后，活动中的工具和 pending 审批都能收敛 |
| Timeout shutdown | 长耗时 shell / FDS 任务在超时后停止并留下可读证据 |
| Cleanup replay | validation cleanup 只清理验证残留，不碰真实 workspace |
| Recovery gate | 失败后可通过 release gate 和 smoke runbook 重新收口 |

## 运行方式

```bash
pnpm test src/server/chaos-suite.test.ts
pnpm typecheck
pnpm lint
```

## 验收口径

1. Chaos Suite 聚焦在恢复和收敛，不单独制造新的执行引擎。
2. abort / timeout / cleanup / recovery 的关键边界都有证据。
3. 若后续加入主动故障注入脚本，先挂到这里，再扩展场景。
