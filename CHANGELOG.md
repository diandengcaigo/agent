# Changelog

All notable changes to AgentHub will be documented in this file.

## [v2.1.0] — 2026-06-26

### Added

- **PAAC (Project Automation & Approval Control)** — 项目管理子系统
  - Projects, ProjectTasks, ProjectTaskDependencies, ProjectEvents, ProjectApprovals 五张新表
  - Project CRUD + 10 种状态机
  - Lease-based 任务认领（claim/complete）
  - 门禁审批（stage-gate approval with resolve）
  - 项目事件审计追踪
  - REST API routes: `/api/projects`, `/api/project-tasks`, `/api/project-approvals`

- **FDS 仿真工具链**
  - `fds_sim` 工具：list_cases, validate, run, mesh_check, analyze_plume
  - `run_async` / `check_status` / `get_results` 异步后台命令
  - `ag_fds_engineer` 内置 Agent（FDS/PyroSim 火灾仿真工程师）
  - `***` 内置 Skill

- **A4.5 实例共享**
  - `POST /api/instances/export` — 导出实例为 gzip 包（Agent/Skill/Memory/配置）
  - `POST /api/instances/import/preview` — 上传 + 冲突检测预览
  - `POST /api/instances/import/confirm` — 冲突解决 + 执行导入
  - Management UI "实例"tab — 导出按钮 + 实例信息卡片
  - Agent 脱敏（apiKey/apiBaseUrl 自动剔除）

- **Management UI** — 管理面板扩展 PAAC + 实例 panel
- **Audit page** — 审计页面支持 PAAC 实体事件类型

### Verification

- typecheck ✅
- 测试：70 files / 472 passed / 1 skipped
- build ✅
- lint: 0 errors / 7 warnings
- E2E: 7 passed (native handoff/blocker)
- Provider smoke: passed (DeepSeek openai-compatible)
- /audit operator notes: verified with real task event data

### Known Limitations

- Provider smoke 门禁仍需外部凭据配置
- Interactive/browser OAuth 仍 deferred
- FDS run_async 依赖本地 FDS 二进制
