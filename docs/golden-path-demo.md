# AgentHub Golden Path Demo 脚本

> **总时长:** 15–20 分钟
> **目标版本:** v1.0.0-rc.1
> **准备:** AgentHub 本地开发服务器已启动（`pnpm dev`），浏览器已打开到 `http://localhost:3000`

---

## Demo 1: Todo App 全流程（约5分钟）

### 目标
展示从创建项目到完成产物的完整 Golden Path，覆盖 AgentHub 的核心项目工作流。

### 前置条件
- AgentHub dev server 运行中
- 浏览器已登录
- 环境变量 `AGENTHUB_E2E_BROWSER_CHANNEL=chrome` 已设置（如使用 Playwright）

### 步骤

| # | 操作 | 预期结果 |
|---|------|---------|
| 1 | 访问 `/projects` 页面 | 看到 "Projects" 标题和 "New project" 按钮 |
| 2 | 点击 "New project" | 跳转到 `/projects/new`，看到 "Create project" 标题 |
| 3 | 在 "Project name" 输入框填写 `Todo Web App` | 输入框显示输入内容 |
| 4 | 在目标输入框填写 `Build a Todo Web App with task management, CRUD operations, and a clean UI.` | 目标描述显示完整 |
| 5 | 点击 "Budget and risk confirmation" 区域确认预算和风险 | 确认区域被激活/展开 |
| 6 | 点击 "Create project" 按钮 | 跳转到项目详情页（`/projects/:id`），显示项目概览 |
| 7 | 导航到 `/projects/:id/tasks`（任务页面） | 看到 "Task execution loop" 标题 |
| 8 | 点击 "Claim ready task" 按钮 | 第一个任务状态变为 `RUNNING` |
| 9 | 在 RUNNING 任务卡片上点击 "Complete" 按钮 | 任务状态变为 `COMPLETED` |
| 10 | 重复 Claim + Complete 完成所有 READY 任务 | 所有任务变为 `COMPLETED` |
| 11 | 导航到 `/projects/:id/approvals`（审批页面） | 看到 "Approval Center" 标题，待审批列表可见 |
| 12 | 点击 "Approve" 按钮审批通过 | 审批状态变为 `APPROVED` |
| 13 | 导航到 `/projects/:id/artifacts`（产物页面） | 看到 "Project artifacts" 标题，Release manifest 可见 |

### 截图建议
- 项目创建表单填写完成状态
- 任务 DAG 图谱视图
- 任务 RUNNING 状态卡片
- 审批通过后 APPROVED 状态
- 产物页面 Release Manifest 展示

---

## Demo 2: Landing Page 多 Agent 协作（约5分钟）

### 目标
展示 Native Multi-Agent 的交接（Handoff）协作流程：Orchestrator 规划 → PM 起草 → Reviewer 审查 → 自动推进。

### 前置条件
- 已完成 Demo 1 或已有包含至少两个 READY 任务的项目
- DeepSeek 或其他 provider API key 已配置
- 自定义 Agent（`ag_orchestrator`, `ag_pm`, `ag_reviewer`）可用

### 步骤

| # | 操作 | 预期结果 |
|---|------|---------|
| 1 | 在 AgentHub 首页，点击 "新建对话" | 弹出 Agent 选择对话框 |
| 2 | 选择 `ag_orchestrator` 并点击 "创建" | 单聊创建成功，进入对话界面 |
| 3 | 输入指令：`Plan a landing page project with PM and Reviewer` | Orchestrator 开始规划，生成任务分配计划 |
| 4 | 在审批面板中，查看待审批的 Handoff 请求 | 显示风险等级（Medium）、目标 Agent（`ag_reviewer`）和原因 |
| 5 | 在审批面板中点击 "Approve" | Handoff 被批准，下游任务自动派发 |
| 6 | 导航到 `/projects/:id/tasks` | 看到新创建的下游任务进入 READY 状态 |
| 7 | 导航到 `/projects/:id/audit` | 审计页显示完整的事件时间线：`task_created → task_assigned → task_started → handoff_requested → handoff_pending_approval → handoff_approved → handoff_dispatched` |
| 8 | 回到对话界面，继续与 Reviewer 交互 | Reviewer 收到审查任务，完成后提交结果 |

### 截图建议
- Orchestrator 生成的调度计划
- Handoff 待审批面板（显示风险等级和目标 Agent）
- 审计页的完整事件时间线
- Agent 对话中的 Handoff 请求消息

---

## Demo 3: 拒绝高风险审批（约3分钟）

### 目标
展示 AgentHub 的风险分类和审批拒绝流程，验证高风险操作的安全控制。

### 前置条件
- 已完成 Demo 1 或有一个包含待审批任务的项目
- 待审批任务含高风险操作（如 `deploy_artifact` / `npm.install`）

### 步骤

| # | 操作 | 预期结果 |
|---|------|---------|
| 1 | 访问 `/projects/:id/approvals` | 看到审批中心页面，高风险审批项标有 `High Risk` 标签 |
| 2 | 点击高风险审批项的详情展开按钮 | 显示风险详情：风险等级、请求的操作、涉及的工具/权限 |
| 3 | 在审批决策输入框填写拒绝理由：`Deploy requires additional security review` | 决策理由显示 |
| 4 | 点击 "Reject" 按钮 | 审批状态变为 `REJECTED` |
| 5 | 刷新页面，验证审批状态持久化 | 审批记录保持 `REJECTED` 状态 |
| 6 | 导航到审计页面 `/projects/:id/audit` | 审计事件流中包含审批拒绝事件和相关决策理由 |
| 7 | 导航到恢复中心 `/projects/:id/recovery` | 恢复页面显示审批决策记录 |

### 截图建议
- 审批中心页面，高风险审批标签
- 审批详情面板（风险等级、请求操作、工具权限）
- 拒绝后 REJECTED 状态的审批项
- 审计页面显示的拒绝事件

---

## Demo 4: 任务失败与恢复（约3分钟）

### 目标
展示任务失败后的恢复流程，包括重试失败任务和释放过期 Lease。

### 前置条件
- 已完成 Demo 1 或有一个项目包含任务
- 至少一个任务处于 FAILED 状态（可通过 API 或模拟触发）

### 步骤

| # | 操作 | 预期结果 |
|---|------|---------|
| 1 | 访问 `/projects/:id/recovery` | 看到恢复中心页面，显示失败任务概览 |
| 2 | 查看失败任务详情 | 显示失败原因、原始任务内容、事件时间线 |
| 3 | 在恢复操作区域，点击 "Requeue failed tasks" | 失败任务被重新加入队列，状态变回 `READY` |
| 4 | 导航到 `/projects/:id/tasks` | 任务页面显示之前 FAILED 的任务现在为 READY |
| 5 | 点击 "Claim ready task" 重新领取 | 任务变为 RUNNING |
| 6 | 完成任务，点击 "Complete" | 任务变为 COMPLETED，验证恢复成功 |
| 7 | 返回恢复中心 `/projects/:id/recovery` | 恢复历史记录中显示 Requque 操作和最新完成状态 |
| 8 | 查看 Checkpoint 列表 | 系统自动记录的检查点可见，可查看恢复历史 |

### 截图建议
- 恢复中心页面，显示 FAILED 任务概览
- Requeue 操作后的任务状态变化
- 恢复历史记录和决策列表
- 检查点（Checkpoint）展示

---

## 附录：Golden Path API 验证

除 UI 操作外，还可以通过 API 独立验证 Golden Path：

```powershell
# 1. Seed golden path 项目
curl -X POST http://localhost:3000/api/projects/golden-path \
  -H "Content-Type: application/json" \
  -d '{"name":"Demo Verification","goal":"Verify golden path"}' 

# 2. 验证项目创建
curl http://localhost:3000/api/projects/:projectId

# 3. 自动化脚本验证（覆盖完整流程）
pnpm golden-path:verify
```

### 自动化脚本覆盖的场景
- 创建 Golden Path 预填充项目（PRD/Build/Verify 三个任务 + 审批 + Artifact Manifest）
- 任务 Claim → Complete 完整循环
- 审批通过
- 任务 FAILED → Requeue → Reclaim → Complete
- 过期 Lease 释放
- 项目状态流转：PLANNING → EXECUTING → VERIFYING → COMPLETED
- 检查点创建和恢复 API 验证
- 事件流和 Outbox API 验证
- Release Manifest API 验证

---

## 检查清单

| 检查项 | Demo 1 | Demo 2 | Demo 3 | Demo 4 |
|--------|--------|--------|--------|--------|
| 项目创建 | ✓ | | | |
| 任务执行循环 | ✓ | | | ✓ |
| 审批操作 | ✓ | ✓ | ✓ | |
| 拒绝审批 | | | ✓ | |
| Handoff 协作 | | ✓ | | |
| 审计时间线 | | ✓ | ✓ | |
| 失败恢复 | | | | ✓ |
| 产物查看 | ✓ | | | |
| 恢复历史 | | | | ✓ |
| 风险分类 | | ✓ | ✓ | |
| **时长** | **5min** | **5min** | **3min** | **3min** |
