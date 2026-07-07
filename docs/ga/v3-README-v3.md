# AgentHub V3 — Multi-Agent Project Execution Workbench

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0B1F2A">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white">
  <img alt="License" src="https://img.shields.io/badge/License-AGPL--3.0-blue">
  <img alt="Status" src="https://img.shields.io/badge/Status-V3%20GA-brightgreen">
</p>

<p align="center">
  <b>English</b>
</p>

> **本地优先 → 企业就绪 · 多 Agent 项目执行工作台**  
> AgentHub 把多 Agent 协作做成 IM 群聊体验 —— Agent 是「联系人」，对话是「工作空间」，Orchestrator 是「群里的项目经理」。  
> V3 引入 PostgreSQL + Redis 生产部署、多租户组织管理、RBAC、审批工作流和 Docker Compose 一键部署。

---

## Table of Contents

- [AgentHub 产品定位](#agenthub-产品定位)
- [快速启动](#快速启动)
  - [Local 开发环境](#local-开发环境)
  - [Docker 生产部署](#docker-生产部署)
- [核心功能演示](#核心功能演示)
  - [1. 项目工作流 (Golden Path)](#1-项目工作流-golden-path)
  - [2. 多 Agent 协作与 Handoff](#2-多-agent-协作与-handoff)
  - [3. 审批与安全模型](#3-审批与安全模型)
  - [4. 审计与恢复](#4-审计与恢复)
- [截图说明](#截图说明)
- [FAQ](#faq)
- [Troubleshooting](#troubleshooting)
- [文档地图](#文档地图)

---

## AgentHub 产品定位

AgentHub 是一款 **本地优先、企业就绪** 的多 Agent 项目执行工作台。

### 核心价值

| 维度 | 描述 |
|------|------|
| **多 Agent 编排** | Orchestrator 自动分解任务为 DAG，分派给多个 Agent 并行/串行执行 |
| **IM 式体验** | Agent 是联系人，对话是工作空间，降低多 Agent 协作认知负担 |
| **安全优先** | 所有工具调用经 ToolGateway 审计，高风险操作需人工审批 |
| **本地优先** | 数据存储在本地 SQLite 或 PostgreSQL，API keys 本地加密，无强制云依赖 |
| **企业就绪** | V3 支持 PostgreSQL + Redis 生产部署、多租户组织管理、RBAC 权限模型 |
| **桌面 + Web** | Electron 桌面应用 (DMG/EXE) + Next.js Web 应用 + Capacitor 移动伴侣 |

### 适用场景

- **开发者个人使用**：本地运行，管理多个 AI Agent 协作完成项目
- **团队协作**：共享 AgentHub 服务器，基于组织/项目隔离权限
- **企业级部署**：PostgreSQL + Redis + Docker Compose，集成 GitHub OAuth，满足合规审计需求

### 架构概要

V3 采用五层架构：

```
UI (React 19 + shadcn/ui)
  → State/Transport (Zustand + SSE)
    → Services (AgentRunner, ToolGateway, EventBus)
      → Adapters (Claude Code, Codex, Custom, Mock)
        → Persistence (SQLite / PostgreSQL + Drizzle ORM)
```

---

## 快速启动

### Local 开发环境

#### 系统要求

| 资源 | 最低要求 | 推荐 |
|------|---------|------|
| OS | Windows 10+, macOS 12+ | Windows 11 / macOS 14+ |
| Node.js | 20.x | 22.x+ |
| pnpm | 9.x (corepack) | 9.x (corepack) |
| 磁盘 | 500 MB | 1 GB |
| RAM | 4 GB | 8 GB |

#### 安装步骤

```bash
# 1. 克隆仓库
git clone <repo-url> agenthub
cd agenthub

# 2. 启用 corepack 并安装依赖
corepack enable
corepack enable pnpm
corepack pnpm install

# 3. (可选) 配置 API Keys
cp .env.example .env.local
# 编辑 .env.local 添加: ANTHROPIC_API_KEY, OPENAI_API_KEY, DEEPSEEK_API_KEY 等

# 4. 启动开发服务器
corepack pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000)。应用在首次启动时自动创建 SQLite 数据库并种子内置 Agent。

#### 验证安装

```bash
# 类型检查
corepack pnpm typecheck

# 运行测试
corepack pnpm test

# 运行 Golden Path 验证
corepack pnpm golden-path:verify
```

#### 桌面应用开发

```bash
# 启动 Electron 开发模式
corepack pnpm electron:dev
```

#### 生产构建

```bash
corepack pnpm build
corepack pnpm start
```

### Docker 生产部署

V3 支持完整的 Docker Compose 生产部署，包含 PostgreSQL 16 + Redis 7。

#### 前置条件

- Docker Engine 24+
- Docker Compose v2+

#### 部署步骤

```bash
# 1. 克隆仓库
git clone <repo-url> agenthub
cd agenthub

# 2. 配置环境变量
cp .env.example.v3 .env
# 编辑 .env:
#   - 设置 DATABASE_URL、REDIS_URL
#   - 生成 AUTH_SECRET (openssl rand -base64 32)
#   - 填写 API Keys

# 3. 启动所有服务
docker compose -f docker-compose.v3.yml --env-file .env up -d

# 4. 检查健康状态
docker compose -f docker-compose.v3.yml ps
# 所有服务应为 "Up" 状态

# 5. 查看日志
docker compose -f docker-compose.v3.yml logs -f app

# 6. 访问应用
open http://localhost:3000
```

#### 服务拓扑

```
┌─────────────┐     ┌──────────────┐     ┌──────────┐
│  Nginx / LB │ ──→ │  AgentHub    │ ──→ │ Postgres │
│  (可选)     │     │  (Next.js)   │     │  16      │
└─────────────┘     └──────┬───────┘     └──────────┘
                           │              ┌──────────┐
                           └────────────→ │ Redis 7  │
                                          └──────────┘
```

#### Docker 管理命令

```bash
# 停止服务
docker compose -f docker-compose.v3.yml down

# 查看日志（实时）
docker compose -f docker-compose.v3.yml logs -f

# 重启特定服务
docker compose -f docker-compose.v3.yml restart app

# 更新并重启
git pull
docker compose -f docker-compose.v3.yml build --pull
docker compose -f docker-compose.v3.yml up -d
```

---

## 核心功能演示

### 1. 项目工作流 (Golden Path)

AgentHub 的核心执行流水线：

```
Project → Task Graph → Run → Approval → Artifact → Preview → Recovery
```

**端到端演示步骤：**

1. **创建项目** — 在 `/projects` 页面点击 "New project"，填写项目名称和描述
2. **任务执行** — 在 `/projects/:id/tasks` 页面，点击 "Claim ready task" 领取任务，执行后点击 "Complete"
3. **审批操作** — 高风险任务等待人工审批，在 `/projects/:id/approvals` 审批或拒绝
4. **查看产物** — 完成的 Artifact 在 `/projects/:id/artifacts` 页面展示

### 2. 多 Agent 协作与 Handoff

AgentHub 支持原生多 Agent Handoff 协作：

- **Orchestrator** 规划任务 → 生成任务分配计划
- **Agent 交接** — Handoff 请求通过审批后，下游任务自动派发
- **审计时间线** — 完整的事件追踪：`task_created → task_assigned → handoff_requested → handoff_approved → handoff_dispatched`

### 3. 审批与安全模型

AgentHub 将 **LLM 输出视为不可信源**，所有副作用操作经过多层安全检查：

| 安全层 | 机制 | 说明 |
|--------|------|------|
| **ToolGateway** | 集中调度器 | 所有工具调用经 `src/server/tool-gateway.ts` 路由、风险分类、审计、持久化 |
| **风险等级** | Low / Medium / High | Low=自动执行；Medium=用户审批；High=审批+风险说明 |
| **文件写入审批** | 待审批写入存储 | `fs_write` 在 review 模式生成 diff，等待批准/拒绝 |
| **Bash 审批** | 分类+等待 | `classifyBashApproval()` 检查危险模式；`waitForBashApproval()` 等待用户决策 |
| **Bash 黑名单** | 查找+拒绝 | `findBannedPattern()` 匹配 POSIX/Windows 黑名单 |
| **工作区沙箱** | 路径约束 | 所有文件/命令工具必须在工作区 CWD 内。符号链接逃逸检测、`.env` 阻止、UNC 路径拒绝 |
| **SecretStore** | AES-256-GCM | API keys 加密存储 |
| **审计追踪** | 完整调用记录 | 每次工具调用记录时间戳、风险等级、审批状态和结果 |

### 4. 审计与恢复

- **审计页面** `/projects/:id/audit` — 完整的事件时间线和操作记录
- **恢复中心** `/projects/:id/recovery` — 失败任务重试、过期 Lease 释放、检查点恢复

---

## 截图说明

> 以下截图使用 Playwright 自动生成。运行 `node scripts/generate-demo-screenshots.mjs` 自动捕获。

### 登录页

![Login Page](images/screenshot-login.png)

*AgentHub 登录页面，支持 GitHub OAuth 和本地认证。登录后可选择组织进入工作台。*

### 项目列表

![Project List](images/screenshot-projects.png)

*项目列表页 (`/projects`)，展示所有项目卡片，包含项目名称、状态、进度条和操作按钮。支持筛选和搜索。*

### Run Timeline

![Run Timeline](images/screenshot-timeline.png)

*任务执行时间线 (`/projects/:id/tasks`)，显示任务的 DAG 依赖关系、执行状态流转 (READY → RUNNING → COMPLETED) 和实时日志流。*

### Approval

![Approval Page](images/screenshot-approval.png)

*审批中心 (`/projects/:id/approvals`)，展示待审批项的风险等级标签 (Low/Medium/High)、操作详情和审批决策按钮 (Approve/Reject)。*

### Artifact

![Artifact Page](images/screenshot-artifact.png)

*产物页面 (`/projects/:id/artifacts`)，展示 Release Manifest、Artifact 预览（Web 应用 iframe 沙箱、文档 markdown 渲染、PPT 幻灯片）和版本历史。*

---

## FAQ

### 常规问题

**Q: AgentHub 和 Claude Code / Codex 有什么区别？**

A: Claude Code 和 Codex 是单 Agent 终端工具，一次对话一个 Agent。AgentHub 是**多 Agent 编排平台**，Orchestrator 可以分解任务并分派给多个专用 Agent 并行/串行执行，并提供 IM 式协作体验、审批工作流和审计追踪。

**Q: 我需要自己的 API Key 吗？**

A: 是的。AgentHub 不提供 LLM API 服务，您需要自带 Anthropic、OpenAI、DeepSeek 或火山方舟的 API Key。Key 通过 SecretStore 加密存储在本地。

**Q: 数据存储在哪里？**

A: 开发模式使用本地 SQLite 文件 (`.agenthub-data/agenthub.db`)。生产部署使用 PostgreSQL，通过 Docker Compose 管理。Agent 工作区文件存储在 `.agenthub-data/workspaces/` 目录。

**Q: 支持哪些 Agent 平台？**

A: 支持 Claude Code、Codex (OpenAI)、Custom (任意 OpenAI 兼容 API)、Mock (测试用)。AgentHub 通过 Adapter 模式支持扩展。

### 部署问题

**Q: Docker 部署需要多少资源？**

A: 最低 2 核 CPU / 4 GB RAM。推荐 4 核 / 8 GB RAM。PostgreSQL 和 Redis 各需约 256 MB RAM。

**Q: 支持 HTTPS 吗？**

A: 生产环境建议前置 Nginx 反向代理处理 SSL 终止，或使用 Docker 的 Traefik 标签自动获取 Let's Encrypt 证书。

**Q: 如何备份数据？**

A: PostgreSQL: `pg_dump -U agenthub agenthub > backup.sql`  
SQLite: 直接复制 `.agenthub-data/agenthub.db` 文件

### 安全相关

**Q: Agent 可以访问我的整个文件系统吗？**

A: 不可以。Agent 的工作区被限定在项目绑定的目录内。所有文件访问经过 Workspace Sandbox 检查，.env 文件、系统目录 (~/.ssh、/etc、C:\Windows 等) 被阻止访问。

**Q: Agent 可以执行任意 Bash 命令吗？**

A: 不可以。所有 Bash 命令经过风险分类和安全检查。高风险命令 (sudo、rm -rf /、curl|sh、fork bombs 等) 被无条件阻止；中风险命令需要用户审批。

---

## Troubleshooting

### 启动问题

**错误: Port 3000 already in use**

```bash
# 查找占用 3000 端口的进程
netstat -ano | grep :3000   # Windows
lsof -i :3000               # macOS

# 使用其他端口
export PORT=3001
corepack pnpm dev
```

**错误: better-sqlite3 native module version mismatch**

```bash
# 重建 Node.js ABI 版本
corepack pnpm sqlite:ensure:node

# 或重建 Electron ABI 版本
corepack pnpm sqlite:ensure:electron

# 完整重建
corepack pnpm electron:rebuild
```

**错误: Missing dependencies after git pull**

```bash
corepack pnpm install
```

### Docker 部署问题

**错误: Docker container exits immediately**

```bash
# 查看详细日志
docker compose -f docker-compose.v3.yml logs app

# 常见原因：数据库连接失败
docker compose -f docker-compose.v3.yml ps
```

**错误: PostgreSQL connection refused**

```bash
docker compose -f docker-compose.v3.yml exec postgres pg_isready -U agenthub
```

**错误: Redis connection refused**

```bash
docker compose -f docker-compose.v3.yml exec redis redis-cli ping
# 应返回 "PONG"
```

### 运行时问题

**错误: API Key not configured**

- 确保在 `.env.local` 或 Docker 环境变量中配置了至少一个 API Key
- 重启服务器后重新加载环境变量

**错误: Task stuck in RUNNING status**

```bash
# 访问恢复中心 /projects/:id/recovery
# 点击 "Requeue failed tasks" 将任务重新加入队列
# 或手动释放过期 Lease
```

**错误: Agent not responding / timeout**

- 检查 API Key 配额是否耗尽
- 检查网络连接
- 在设置中切换备用 Provider/Model

**错误: HMR (Hot Module Replacement) not working**

```bash
# 清理 Next.js 缓存
rm -rf .next/
corepack pnpm dev
```

### 迁移问题

**从 V2 升级到 V3 遇到问题？**

请参考 [docs/upgrade-v2-to-v3.md](docs/upgrade-v2-to-v3.md) 或 [docs/v3-rollback-guide.md](docs/v3-rollback-guide.md)。

---

## 文档地图

| 文档 | 描述 |
|------|------|
| [docs/quick-start.md](docs/quick-start.md) | 10 分钟快速启动指南 |
| [docs/golden-path-demo.md](docs/golden-path-demo.md) | Golden Path 端到端演示脚本 |
| [docs/security-and-approval.md](docs/security-and-approval.md) | 完整安全模型 |
| [docs/docker-deployment-guide.md](docs/docker-deployment-guide.md) | Docker Compose 生产部署指南 |
| [docs/postgres-migration-guide.md](docs/postgres-migration-guide.md) | SQLite → PostgreSQL 迁移指南 |
| [docs/organization-rbac-guide.md](docs/organization-rbac-guide.md) | 多租户组织管理与 RBAC |
| [docs/auth-oidc-configuration.md](docs/auth-oidc-configuration.md) | OIDC 认证配置 |
| [docs/queue-worker-operations.md](docs/queue-worker-operations.md) | 队列与 Worker 运维指南 |
| [docs/v3-architecture.md](docs/v3-architecture.md) | V3 架构说明 |
| [docs/release-notes-v3.0.0.md](docs/release-notes-v3.0.0.md) | V3.0.0 发布说明 |
| [docs/known-issues-v3.md](docs/known-issues-v3.md) | V3 已知问题 |
| [docs/v3-rollback-guide.md](docs/v3-rollback-guide.md) | V3 回滚指南 |
| [OVERVIEW.md](OVERVIEW.md) | 代码库概览与实现状态 |

---

<p align="center">
  <i>AgentHub V3 · AGPL-3.0-only · 2026</i>
</p>
