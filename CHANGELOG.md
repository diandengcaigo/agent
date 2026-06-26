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
  - `ag_fds_engineer` 内置 Agent（FDS/PyroSim 火灾仿真工程师）
  - `***` 内置 Skill

- **Management UI** — 管理面板扩展 PAAC 项目/任务监控视图
- **Audit page** — 审计页面支持 PAAC 实体事件类型

### Changed

- `src/db/bootstrap.ts` — 自举 PAAC 表 + FDS agent/skill seed
- `src/server/tools/registry.ts` — 注册 fds_sim 工具
- `src/shared/agent-builder-config.ts` — FDS 工具配置

### Verification

- typecheck ✅
- 测试：69 files / 457 passed / 1 skipped
- build ✅
- lint: 0 errors / 7 warnings
- E2E: 7 passed (native handoff/blocker)
- Provider smoke: skipped (missing external credentials)

### Known Limitations

- Provider smoke 门禁仍需外部凭据配置
- Interactive/browser OAuth 仍 deferred
- FDS run 依赖本地 FDS 二进制
