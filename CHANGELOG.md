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
  - Management UI "实例"tab — 实例信息、导出下载、导入预览、冲突策略、确认导入
  - Agent 脱敏（apiKey/apiBaseUrl 自动剔除）
  - Preview/confirm 使用共享 pending token store，避免预览 token 确认时丢失
  - 导入执行覆盖 Agent、Skill、Memory、Conversation、Message、Cron、Webhook、Artifact
  - 冲突策略支持 skip / overwrite / rename，预览区分 ID、Memory 内容、Webhook path 冲突

- **Management UI** — 管理面板扩展 PAAC + 实例 panel
- **Audit page** — 审计页面支持 PAAC 实体事件类型

### Verification

- typecheck ✅
- A4.5 focused tests ✅ (`instance-export-service`, `instance-import-service`, import preview→confirm route)
- A4.5 round-trip ✅（临时源实例导出 → 临时目标实例导入 → 校验实体计数）
- 测试：72 files / 486 passed / 1 skipped（隔离 `AGENTHUB_DATA_DIR`）
- build ✅
- lint: 0 errors / 7 warnings
- E2E: 7 passed (native handoff/blocker); Management e2e 2 passed
- P5 local hardening: mobile build ✅; Docker compose config ✅; FDS focused tests ✅
- Provider smoke: configuration-gated; formal v1.0 still requires real provider smoke evidence
- /audit operator notes: verified with real task event data

### Known Limitations

- Provider smoke 门禁仍需外部凭据配置
- Interactive/browser OAuth 仍 deferred
- FDS run_async 依赖本地 FDS 二进制
