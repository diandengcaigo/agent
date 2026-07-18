# AgentHub V9 反馈与遥测计划

> **版本:** v9.0.0
> **最后更新:** 2026-07-18
> **状态:** 运营基线 — 反馈与遥测计划

---

## 目录

- [1. 概述](#1-概述)
- [2. 事件定义](#2-事件定义)
- [3. 隐私边界](#3-隐私边界)
- [4. 反馈入口](#4-反馈入口)
- [5. 改进 Pipeline](#5-改进-pipeline)

---

## 1. 概述

V9 运营阶段需要一套轻量、可执行的遥测与反馈机制，以便在维护周期内持续发现、分类、修复问题，并在后续版本（V10+）中闭环改进。本计划定义了三个核心维度：

| 维度 | 用途 | 目标受众 |
|------|------|---------|
| **遥测（Telemetry）** | 自动采集系统健康与使用数据 | 平台运维、开发 |
| **反馈（Feedback）** | 用户/合作伙伴主动报告问题与建议 | 所有用户 |
| **改进（Improvement）** | 从数据到修复的闭环流程 | 开发、QA、产品 |

---

## 2. 事件定义

### 2.1 错误追踪（Error Tracking）

| 事件类别 | 事件名称 | 触发条件 | 采集字段 | 敏感字段（排除） |
|---------|---------|---------|---------|----------------|
| **应用崩溃** | `app.crash` | Electron 进程异常退出 / uncaught exception | `error_message`, `stack_trace`, `app_version`, `os`, `arch` | 文件路径中的用户名 |
| **API 错误** | `api.error` | HTTP 5xx 响应 | `endpoint`（不含 path params）, `status_code`, `error_code`, `duration_ms` | 请求体、用户 ID、token |
| **数据库错误** | `db.error` | SQLite / PostgreSQL 查询失败 | `operation`, `error_code`, `db_type` | SQL 参数值、行数据 |
| **队列错误** | `queue.error` | BullMQ 任务失败 | `queue_name`, `job_id`（匿名）, `error_message` | 任务 payload |
| **工具调用错误** | `tool.error` | 工具执行失败（超时/权限/异常） | `tool_name`, `error_type`, `duration_ms` | 工具参数、输出内容 |
| **认证失败** | `auth.failure` | OIDC / Session 验证失败 | `provider`, `failure_reason` | 用户名、密码、token |

### 2.2 性能追踪（Performance Tracking）

| 事件类别 | 事件名称 | 采集频率 | 采集字段 | 阈值告警 |
|---------|---------|---------|---------|---------|
| **页面加载** | `perf.page_load` | 每次路由切换 | `route_name`, `load_time_ms`, `ttfb_ms`, `dom_ready_ms` | > 3000ms |
| **API 响应** | `perf.api_response` | 每次 API 调用（采样 10%） | `endpoint_group`, `p50_ms`, `p95_ms`, `p99_ms` | p95 > 2000ms |
| **Agent 执行** | `perf.agent_exec` | 每次 agent 任务完成 | `steps`, `total_ms`, `max_step_ms`, `tool_call_count` | > 60000ms |
| **数据库查询** | `perf.db_query` | 每次查询（采样 5%） | `table`, `operation`, `duration_ms` | > 500ms（单次） |
| **内存使用** | `perf.memory` | 每 60s | `heap_used_mb`, `heap_total_mb`, `rss_mb` | heap > 80% of total |
| **磁盘使用** | `perf.disk` | 每 300s | `db_size_mb`, `upload_dir_mb`, `free_disk_mb` | free < 500MB |

### 2.3 使用量追踪（Usage Tracking）

| 事件类别 | 事件名称 | 触发条件 | 采集字段 | 用途 |
|---------|---------|---------|---------|------|
| **活跃实例** | `usage.instance_active` | 应用启动 | `app_version`, `os`, `arch`, `db_type`（sqlite/pg） | 版本分布、平台分布 |
| **功能使用** | `usage.feature` | 功能入口被触发 | `feature_name`, `action`（open/invoke/export） | 功能热度分析 |
| **Agent 调用** | `usage.agent_run` | Agent 执行完成 | `agent_type`, `steps_count`, `result`（success/failure） | 利用率与成功率 |
| **对话** | `usage.conversation` | 新建对话 / 消息发送 | `message_count`, `model_provider`, `model_name` | 用户活跃度 |
| **联邦操作** | `usage.federation` | 跨组织执行 / 发布 / 安装 | `operation`（publish/install/invoke）, `partner_count` | 网络利用率 |
| **导出** | `usage.export` | 导出作业完成 | `format`（pdf/json/csv）, `size_kb` | 导出需求分析 |

### 2.4 采集方式

```typescript
// 遥测事件统一接口（src/server/telemetry/telemetry-service.ts）
interface TelemetryEvent {
  category: 'error' | 'perf' | 'usage';
  name: string;
  timestamp: string;         // ISO 8601
  properties: Record<string, string | number | boolean>;
  sessionId: string;         // 匿名会话标识
  appVersion: string;
  os: string;
  arch: string;
}
```

**存储策略：**

| 级别 | 存储位置 | 保留周期 | 说明 |
|------|---------|---------|------|
| **本地** | `~/.agenthub/telemetry/` | 30 天 | SQLite 轮转日志，单个文件 ≤ 10MB |
| **可选上报** | 配置的远端端点 | 90 天 | 仅在用户明确同意后启用 |

---

## 3. 隐私边界

### 3.1 不收集的数据（Never Collect）

| 类别 | 说明 |
|------|------|
| **个人身份信息（PII）** | 用户名、邮箱、IP 地址、设备名 |
| **认证凭据** | API Key、OAuth Token、密码、Session ID |
| **对话内容** | 用户发送的消息、Agent 生成的内容 |
| **文件内容** | 工具操作的文件数据、上传的附件 |
| **组织/合作伙伴名称** | 组织名称、合作伙伴名称、项目名称 |
| **本地文件路径** | 含用户名的绝对路径（使用匿名路径映射） |
| **数据库数据** | 表中的业务数据行 |

### 3.2 数据匿名化规则

```
# 文件路径匿名化
C:\Users\Alice\agenthub\projects\project_x  →  {user_home}\agenthub\projects\{anonymized}

# 对象标识符
org_abc123  →  {org}
proj_def456 →  {proj}
```

### 3.3 用户控制

| 控制项 | 默认值 | 配置路径 |
|--------|-------|---------|
| 遥测开关 | OFF | 设置 → 隐私 → 允许遥测 |
| 错误上报 | ON（仅崩溃） | 设置 → 隐私 → 允许崩溃上报 |
| 查看采集数据 | — | 设置 → 隐私 → 查看本地遥测日志 |
| 清除本地数据 | — | 设置 → 隐私 → 清除遥测数据 |

### 3.4 合规声明

遥测系统设计遵循以下原则：

- **本地优先**: 所有事件默认仅写入本地日志，不上传
- **知情同意**: 任何远程上报都需用户在设置中明确启用
- **数据最小化**: 只采集诊断所必需的字段
- **可追溯**: 用户可随时查看已采集的数据并清除

---

## 4. 反馈入口

### 4.1 用户反馈渠道

| 渠道 | 适用场景 | 入口位置 |
|------|---------|---------|
| **GitHub Issues** | Bug 报告、功能请求 | [github.com/.../issues](https://github.com/your-org/agenthub/issues) |
| **应用内反馈** | 快速反馈（截图/断网场景） | 设置 → 帮助 → 发送反馈 |
| **Support Bundle** | 故障诊断（预打包日志信息） | 设置 → 帮助 → 导出支持包 |
| **合作伙伴联系** | 商业/合作问题 | 文档中的联系方式 |

### 4.2 Bug 报告模板

```markdown
---
name: Bug 报告
about: 报告 AgentHub V9 中的问题
title: '[V9] '
labels: bug, v9
assignees: ''
---

**描述问题**
清晰简洁地描述问题。

**复现步骤**
1. 打开 '...'
2. 点击 '....'
3. 看到错误

**预期行为**
清晰描述你期望发生的事情。

**截图/日志**
如果适用，添加截图或错误日志。

**环境信息**
- AgentHub 版本: v9.0.0
- 操作系统: [e.g. Windows 11 / macOS 14]
- 数据库模式: [SQLite / PostgreSQL]
- 浏览器/客户端: [e.g. Electron / Chrome 120]

**支持包**
- [ ] 我已附加支持包（设置 → 帮助 → 导出支持包）
```

### 4.3 功能请求模板

```markdown
---
name: 功能请求
about: 为 AgentHub V9 提出改进建议
title: '[FEATURE] '
labels: enhancement
assignees: ''
---

**解决的问题**
描述你的需求场景。

**建议的方案**
清晰简洁地描述你希望看到的功能。

**替代方案**
描述你考虑过的替代方案。

**附加上下文**
其他有助于理解的信息（截图、链接等）。
```

### 4.4 反馈标签体系

| 标签 | 用途 |
|------|------|
| `bug` | 确认的缺陷 |
| `enhancement` | 功能请求/改进建议 |
| `question` | 使用咨询 |
| `v9` | V9 版本问题 |
| `security` | 安全相关问题 |
| `performance` | 性能问题 |
| `documentation` | 文档缺失或不准确 |
| `duplicate` | 重复报告 |
| `wontfix` | 当前版本不修复（需说明原因） |

---

## 5. 改进 Pipeline

### 5.1 反馈生命周期

```
用户报告 → 分类（Triage） → 评估（Assess） → 修复（Fix） → 验证（Verify） → 发布（Release） → 关闭（Close）
```

### 5.2 分类标准

| 优先级 | 标签 | 响应时间 | 修复时间 | 示例 |
|--------|------|---------|---------|------|
| **P0** | `critical` | 4h | 24h | 数据丢失、认证崩溃、安全漏洞 |
| **P1** | `high` | 8h | 72h | 主要功能不可用、性能严重下降 |
| **P2** | `medium` | 48h | 下一补丁 | 次要功能异常、UX 问题 |
| **P3** | `low` | 1周 | 下一版本 | UI 小瑕疵、文档改进、功能建议 |

### 5.3 改进流程

```mermaid
graph TD
    A[用户通过 Issue/应用反馈] --> B{Triage 评估}
    B -->|Bug| C[确认复现]
    B -->|Feature| D[需求评审]
    B -->|Question| E[回复]
    
    C --> F[打标签/分配责任人]
    F --> G[开发修复]
    G --> H[代码审查]
    H --> I[自动化测试]
    I --> J[Staging 验证]
    J --> K[补丁发布]
    
    D --> L[产品评估]
    L --> M[纳入 Roadmap]
    M --> N[后续版本实现]
    
    K --> O[关闭 Issue / 通知用户]
    N --> O
```

### 5.4 运营节奏

| 活动 | 频率 | 负责角色 |
|------|------|---------|
| Issue 二次分类 | 每日 | Triage 负责人 |
| P0/P1 修复状态同步 | 每日站会 | 开发团队 |
| Telemetry 数据 Review | 每周 | 平台运维 |
| 反馈趋势分析 | 每两周 | 产品经理 |
| 用户反馈满意度回访 | 每月 | 客户成功 |
| 遥测与反馈流程改进 | 每季度 | 全体 |

### 5.5 遥测驱动的告警规则

| 告警名称 | 条件 | 通知渠道 | 严重程度 |
|---------|------|---------|---------|
| 崩溃率异常 | 崩溃率 > 5%/天 | Email + Slack | P0 |
| API 错误率激增 | 5xx 错误率 > 10%/5min | Slack | P1 |
| 数据库响应恶化 | p95 查询时间 > 2000ms | Slack | P2 |
| Agent 执行超时 | 执行时间 > 120s 占比 > 20% | Slack | P2 |
| 磁盘空间告警 | 剩余空间 < 500MB | Email | P1 |
| 功能使用下降 | 某功能使用量周环比下降 > 50% | Slack | P3 |

---

## 附录 A: 遥测数据存储 Schema

```sql
-- 本地遥测 SQLite 轮转表
CREATE TABLE telemetry_events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    category    TEXT NOT NULL,       -- error | perf | usage
    name        TEXT NOT NULL,
    timestamp   TEXT NOT NULL,       -- ISO 8601
    properties  TEXT NOT NULL,       -- JSON object
    session_id  TEXT NOT NULL,
    app_version TEXT NOT NULL,
    os          TEXT,
    arch        TEXT,
    created_at  TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_telemetry_category ON telemetry_events(category);
CREATE INDEX idx_telemetry_timestamp ON telemetry_events(timestamp);
```

## 附录 B: 相关文档

- [`docs/v9/v9-risk-known-issues-register.md`](./v9-risk-known-issues-register.md) — 已知风险与问题登记
- [`docs/v9/v9-wp7-ga-signoff.md`](./v9-wp7-ga-signoff.md) — GA 签核记录
- [`docs/v9/v9-wp7-support-bundle-verification.md`](./v9-wp7-support-bundle-verification.md) — 支持包验证
- [`docs/known-issues-v3.md`](../known-issues-v3.md) — V3 GA 已知问题（格式参考）
