# AgentHub 开物审计报告

> 审计日期: 2026-06-25
> 方法论: 分析调研（规模八） · 演示级
> 项目: AgentHub v2.1 (E:\bitdance-agenthub)

---

## 1. 基线扫描

| 检查项 | 结果 | 说明 |
|--------|------|------|
| TypeScript 编译 | ✅ 通过 | `tsc --noEmit` 零新增错误（仅 pre-existing drizzle/next node_modules 噪声） |
| Git 状态 | ✅ 已修复 | 审计开始时 1 个脏文件（project-memories type cast），已提交 `2e1960a` |
| TypeScript 文件 | ✅ 329 个 | 覆盖 55 测试文件 + 后端 + 前端 + 适配器 |
| DB 文件 | ✅ 1.9MB | `.agenthub-data/agenthub.db` 正常，WAL 模式已启用 |

## 2. 代码完整性

| 检查项 | 结果 | 说明 |
|--------|------|------|
| Import 解析 | ✅ | 所有 `@/` 别名正常解析 |
| 循环依赖 | ✅ | 未检测到（工具→registry 单向，service→client 单向） |
| 未使用文件 | ⚠️ 未检查 | 建议后续跑 `knip` 检测 dead code |

## 3. 架构一致性

### 3.1 工具注册完整对齐 ✅

| Registry 导入 | 工具文件 | 状态 |
|--------------|---------|------|
| askUserTool | ask-user.ts | ✅ |
| bashTool | bash.ts | ✅ |
| deployArtifactTool | deploy-artifact.ts | ✅ |
| deployWorkspaceTool | deploy-workspace.ts | ✅ |
| etfLabTool | etf-lab.ts | ✅ (v2.1 新增) |
| fsListTool | fs-list.ts | ✅ |
| fsReadTool | fs-read.ts | ✅ |
| fsWriteTool | fs-write.ts | ✅ |
| planTasksTool | plan-tasks.ts | ✅ |
| readArtifactTool | read-artifact.ts | ✅ |
| readAttachmentTool | read-attachment.ts | ✅ |
| reportTaskResultTool | report-task-result.ts | ✅ |
| reportTaskStatusTool | report-task-status.ts | ✅ |
| writeArtifactTool | write-artifact.ts | ✅ |

**14 件工具，14 个文件，0 遗漏。**

### 3.2 Agent 工具引用验证 ✅

| Agent | toolNames | 状态 |
|-------|----------|------|
| Orchestrator (ag_orchestrator) | plan_tasks, ask_user, fs_list, fs_read, read_attachment, read_artifact | ✅ |
| PM 小灰 (ag_pm) | write_artifact, read_artifact, read_attachment, ask_user, fs_list, fs_read | ✅ |
| UI 设计师 (ag_designer) | write_artifact, read_artifact, read_attachment, ask_user, fs_list, fs_read | ✅ |
| 前端工程师 (ag_frontend) | write_artifact, deploy_artifact, deploy_workspace, read_artifact, read_attachment, ask_user, fs_list, fs_read, fs_write, bash | ✅ |
| Reviewer (ag_reviewer) | read_artifact, read_attachment, ask_user, fs_list, fs_read, bash | ✅ |
| ETF 分析师 (ag_etf_analyst) | etf_lab, read_artifact, ask_user | ✅ (v2.1 新增) |

**6 个 Agent，所有 toolNames 在 registry 中均有对应。**

### 3.3 API 路由 ✅

76 个 route.ts 文件，覆盖 49 个端点（含 2.0 新增的 11 个端点）。

### 3.4 DB Schema ✅

20 张表，全部通过 Drizzle ORM 定义，bootstrap.ts 自动建表幂等。

## 4. 安全基线扫描

| 检查项 | 结果 | 详情 |
|--------|------|------|
| 硬编码密钥 | ✅ 通过 | 检测到的 `apiKey` 均为 zod schema 字段定义和 UI 输入表单，实际值来自 env/DB。无泄露。 |
| .gitignore 覆盖 | ✅ 通过 | `.env*` 已覆盖 `.env.local`（回扫误报）。node_modules、.next、.agenthub-data、dist 均覆盖。 |
| 明文密码 | ✅ 通过 | 0 处检测到明文密码赋值。 |

## 5. 发现与建议

### P0 · 已修复
- ✅ `project-memories/route.ts` 类型断言（`2e1960a`）

### P1 · 建议
- 无 P1 问题

### P2 · 改进空间
- 运行 `knip` 检测未使用的 dead code
- 补齐 `AGENTHUB_REAL_SMOKE_PROVIDER` 环境变量后跑烟雾测试
- better-sqlite3 版本与测试环境 Node 版本对齐（子 Agent 测试需 Hermes Node v22）

---

## 门禁结果

| 门禁 | 状态 |
|------|------|
| TypeScript 编译 | ✅ |
| Git 无脏文件 | ✅ |
| 硬编码密钥 | ✅ |
| .gitignore 完整 | ✅ |
| 明文密码 | ✅ |
| 工具注册对齐 | ✅ |
| Agent 工具引用 | ✅ |

**全部门禁：通过 ✅**
