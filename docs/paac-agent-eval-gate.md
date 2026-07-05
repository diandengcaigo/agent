# PAAC Agent Eval Gate

更新时间：2026-06-28

## 目标

把 Agent 结果评估的核心判定收束成一套可运行、可复核的本地门禁，作为 `PAAC-146 Agent Eval Gate` 的实现基线。

## 当前覆盖

- 任务结果解析与归一化：`src/server/task-result-report.ts`
- 任务结果评估：`evaluateTaskResultReport`
- 代码任务的可运行验证门槛：`CODE_TASK_RUNNABLE_REQUIRED_EVIDENCE`
- 独立验证与共模降级：`summarizeVerificationIndependence`
- 评估门禁摘要：`src/server/agent-eval-gate.ts`
- 评估门禁 API：`src/app/api/paac/agent-eval-gate/route.ts`

## 门禁矩阵

| 检查项 | 预期 |
|---|---|
| Intake parser | 直接对象与 MCP 文本包装都能解析出 `TaskResultReport` |
| Review evaluation | 完整 review 报告在 acceptance criteria 全满足时通过 |
| Code verification | `taskKind=code` 时必须有成功的 build/test/typecheck 类验证命令 |
| Negative cases | `blocked` 报告与缺失报告都会被拒绝 |
| Independent verifier | verifier 必须混合任务报告与至少一种独立 runtime 证据源，相关性过高时降级 |

## 运行方式

```bash
pnpm test src/server/task-result-report.test.ts src/server/agent-eval-gate.test.ts
pnpm typecheck
pnpm lint
```

## 验收口径

1. 评估逻辑仍然由 `task-result-report` 驱动，没有新增平行口径。
2. 代表性正例和反例都有测试覆盖。
3. 控制台和 API 都能读到门禁摘要。
4. 后续如果调整任务完成判定，先同步这里，再改评估代码。
