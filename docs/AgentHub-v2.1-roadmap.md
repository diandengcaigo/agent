# AgentHub 下一步推进计划

> v2.1 — 产品化 + 生态打通
>
> 不改五层架构，在现有模式上叠加新功能。

---

## 当前状态（2026-06-26）

| 项 | 状态 | 当前落点 |
|---|---|---|
| A1 数据目录可配置 | ✅ 已落地 | `AGENTHUB_DATA_DIR` 已接入启动和验证路径 |
| A2 启动页选择实例 | ✅ 已落地 | 实例选择/数据目录启动路径已由当前代码追上 |
| A3 Docker 一键部署 | ✅ 已落地 | 容器化交付已由当前代码追上 |
| A4 Skill 导出/导入 | ✅ 已落地 | Skill 迁移能力已由当前代码追上 |
| A4.5 实例共享 | ✅ 已落地 | Management 实例页支持导出、导入预览、冲突策略、确认导入；Cron/Webhook/Artifact 已进入 round-trip 导入验证 |
| B1 ETF 量化分析师 | ✅ 已落地 | `etf_lab` + `ag_etf_analyst` + Skill |
| B2 FDS 火灾仿真工程师 | ✅ 已落地 | `fds_sim` + `ag_fds_engineer` + `sk_fds_simulation` |

本文件以下保留原设计说明作历史上下文；不要再把 A1/A2/A3/A4/B1/B2 当作开放待办。当前真正的 release 阻塞是 provider smoke 和未来真实 provider 数据下的 `/audit` operator notes 复看。

---

## PAAC 企业实施基线推进（2026-06-28）

> 这条线是当前阶段的新增主线，来自两份 PAAC HTML 基线文档的差异分析。
>
> PAAC 控制台见：`src/app/management/paac/page.tsx`
>
> 对应的详细执行计划见：`docs/superpowers/plans/2026-06-28-paac-v6x-gap-plan.md`
>
> 对应的执行登记册见：`docs/paac-gap-registry.md`

### 当前已完成

- PAAC 项目、任务、事件、审批的服务层闭环已接入 AgentHub。
- `/management` 已能操作 PAAC Projects 面板。
- 任务/审批生命周期会自动写入 project events。
- PAAC diff ledger 已补入 `docs/paac-diff-ledger.md`，boundary lock 已补入 `docs/paac-boundary-lock.md`。
- 企业验收入口已落地为 `src/server/paac-enterprise-acceptance.ts` 和 `src/app/api/projects/[id]/enterprise-acceptance/route.ts`，管理面可直接运行 acceptance report。
- delivery dossier 已落地为 `src/server/paac-delivery-dossier.ts` 和 `src/app/api/projects/[id]/delivery-dossier/route.ts`，管理面可直接运行交付支持包与冻结基线检查。
- 责任域基线已补入 `docs/paac-raci.md` 与 `.github/CODEOWNERS`。
- runtime provider catalog 已补入 `src/server/runtime-provider-catalog.ts`、`src/app/api/runtime/providers/route.ts`，并在管理面展示。
- PAAC 备份/恢复统一入口已补入 `src/app/api/paac/backup/route.ts` 与 `src/app/api/paac/restore/*`。

### 当前已完成的主任务

| 序号 | 任务 | 目标 |
|---|---|---|
| 1 | PAAC 差异总账 | 把 `PAAC-115..166` 逐项拆成可追踪任务 |
| 2 | 完成定义与边界锁定 | 明确当前阶段做什么、不做什么 |
| 3 | RACI / CODEOWNERS / 责任域 | 为企业级改动建立审批边界 |
| 4 | Enterprise Acceptance Automation | 先把验收变成可执行流程 |
| 5 | 第一条 Enterprise Vertical Slice | ✅ 已落地 | `src/server/paac-delivery-dossier.ts` + `docs/paac-vertical-slice-01.md` |
| 6 | 迁移 / 备份 / 恢复 / 升级验收 | ✅ 已落地 | `src/app/api/paac/backup/*` + `src/app/api/paac/restore/*` |
| 7 | Customer Handover / Support Pack | ✅ 已落地 | `docs/paac-support-pack.md` + delivery dossier |
| 8 | runtime/provider catalog | ✅ 已落地 | `src/server/runtime-provider-catalog.ts` + `/api/runtime/providers` |
| 9 | 安全 / 隔离 / 可观测性 / 供应链 | ✅ 已落地 | `docs/paac-compliance-baseline.md` + `docs/paac-supply-chain.md` |
| 10 | PAAC-157..166 runtime 扩展 PR | ✅ 已落地 | `docs/paac-runtime-extension-prs.md` |
| 11 | V6.1 冻结与收口 | ✅ 已落地 | `docs/paac-freeze-baseline.md` |

这组任务已经完成闭环，后续推进只保留正式变更入口和 runtime 扩展研究，不再把它们当成当前阻塞项。

### 推荐推进顺序

`gap-registry -> boundary-lock -> raci-baseline -> acceptance-runner -> vertical-slice-01 -> ops-pack -> provider-catalog -> freeze-baseline`

### 这条线的原则

- 不再继续扩写“大而全架构”，先做真实实现和证据。
- 先做验收闭环，再做 runtime 扩展。
- 交付与交接包必须和 runbook、备份恢复、证据包一起落地。

---

## 路线 A：产品化（4 阶段）

### A1 · 数据目录可配置（L1 改动）

**现状**：`src/db/client.ts` 硬编码路径到项目内 `.agenthub-data/`。
**目标**：启动时读 `AGENTHUB_DATA_DIR` 环境变量，不改 DB schema。

**改动文件（2 个）**：

| 文件 | 改动 |
|------|------|
| `src/db/client.ts` | 第 ~4 行 `const DATA_DIR` 从 `path.resolve(process.cwd(), '.agenthub-data')` 改为 `process.env.AGENTHUB_DATA_DIR ?? path.resolve(process.cwd(), '.agenthub-data')` |
| `src/server/platform.ts` | 已暴露 `currentPlatform`；如需把 dataDir 传给前端，加一个 `AGENTHUB_DATA_DIR` → SSR props 或 `/api/platform` 返回 |

**验证**：`AGENTHUB_DATA_DIR=/tmp/test-hub pnpm dev` → 在 `/tmp/test-hub/` 里创建新 DB。

---

### A2 · 启动页选择实例（L5 改动）

**目标**：用户打开 AgentHub 时，看到"选择已有实例"或"新建实例"的页面。

**改动文件（3 个）**：

| 文件 | 改动 |
|------|------|
| `src/app/page.tsx` | 检测是否存在 `.agenthub-data/agenthub.db`；不存在 → 渲染 `<InstancePicker>`；存在 → 正常进聊天 |
| `src/app/instance-picker/page.tsx` | **新文件** — 列出 `~/.agenthub-instances/` 下所有目录（或用 localStorage 记住的历史路径），选一个 → 设 cookie/env 重定向 |
| `src/app/layout.tsx` | 添加 `/instance-picker` 路由注册 |

**不做的**：不引入登录页、密码、多用户。一个 AgentHub 实例 = 一个人。多人用同一台机器 = 各自在不同目录下开不同端口。

---

### A3 · Docker 一键部署

**目标**：`docker compose up` 即起。

**新增文件（3 个）**：

| 文件 | 用途 |
|------|------|
| `Dockerfile` | `FROM node:22-alpine`，多阶段构建，最终运行镜像走 standalone 输出 |
| `docker-compose.yml` | 映射 `./agenthub-data:/app/.agenthub-data` 持久化，暴露 3000，设 `AGENTHUB_DATA_DIR` |
| `.dockerignore` | 排除 node_modules、.git、e2e、mobile，保留构建所需脚本 |

**验证状态**：`docker compose config` 已通过；镜像构建需要本机 Docker daemon 复核。

---

### A4 · Skill 导出/导入（L3 + L5）

**目标**：AgentHub 实例之间分享 Skill。

**API 改动（1 个路由）**：

| 端点 | 操作 | 说明 |
|------|------|------|
| `GET /api/agent-skills/export?id=sk_xxx` | 导出单个 Skill 为 JSON | 返回 `{ id, name, description, content, trigger_keywords, tags }` |
| `GET /api/agent-skills/export?all=true` | 导出全部 |
| `POST /api/agent-skills/import` | 导入 JSON（冲突时跳过或覆盖） | body = 上述 JSON |

**UI 改动（管理面板加 3 个按钮）**：

- 每个 Skill 加"导出 JSON"按钮
- 面板顶部加"导入 Skill"按钮 → 弹出文件选择器
- 列表刷新后显示新导入的 Skill

---

## 路线 B：生态打通（2 个 Agent）

### B1 · ETF 量化分析师

**工具 `etf_lab`——像 bash 工具一样调外部 CLI**

新增 `src/server/tools/etf-lab.ts`：

```typescript
// ToolDef 结构
{
  name: 'etf_lab',
  description: '运行 ETF 量化回测。调用本地 etf-lab CLI，支持 factor_backtest、weekly_rotation、grid_search 等子命令。',
  parameters: {
    type: 'object',
    properties: {
      command: { type: 'string', enum: ['factor_backtest', 'weekly_rotation', 'grid_search', 'analyze', 'list_factors'] },
      args: { type: 'object', description: 'JSON，命令参数。如 {"factor_name":"momentum","start_date":"2025-01-01"}' },
      timeout_ms: { type: 'number', default: 120000 }
    },
    required: ['command']
  },
  handler: async (args, ctx) => {
    // 1. 校验参数
    // 2. 拼 shell 命令: uv run etf-lab <command> --json <args>
    // 3. spawn 子进程，限时 120s
    // 4. 截断 stdout 到 8000 chars
    // 5. 返回 { ok: true, value: { stdout, stderr, exitCode, parsed?: JSON } }
  }
}
```

**注册到 `tools/registry.ts`**：加一行 `register(etfLabTool)`。

**新增内置 Agent**（加到 `builtin-agents.ts`）：

```typescript
{
  id: 'ag_etf_analyst',
  name: 'ETF 分析师',
  avatar: '📈',
  description: '量化分析师。跑 ETF 因子回测、周度轮动、网格搜索，输出净值曲线和归因报告。',
  capabilities: ['quant', 'etf', 'backtest'],
  systemPrompt: `你是 A 股 ETF 量化分析师。你通过 etf_lab 工具调用本地量化引擎。

工作方式：
1. 用户问策略相关问题时，先用 etf_lab(command='list_factors') 查看可用因子。
2. 根据用户意图选择合适的子命令（factor_backtest / weekly_rotation / grid_search）。
3. 回测完成后，解读 stdout 输出的 JSON 结果：净值曲线、年化收益、最大回撤、夏普比率。
4. 用通俗语言总结结果给用户，必要时给出改进建议。

注意：
- etf_lab 的 args 必须是合法 JSON 对象，键名用 snake_case。
- 回测可能耗时 30-120 秒，一次只跑一个命令。
- 结果中的数值保留 2 位小数。`,
  adapterName: 'custom',
  modelProvider: 'deepseek',
  modelId: 'deepseek-v4-flash',
  toolNames: ['etf_lab', 'read_artifact', 'ask_user'],
  isBuiltin: true,
  isOrchestrator: false,
  supportsVision: false,
  createdAt: Date.now(),
}
```

**新增 Skill**（加到 `builtin-agent-skills.ts`）：

```typescript
{
  id: 'sk_etf_backtest',
  agent_id: 'ag_etf_analyst',
  name: 'etf-backtest',
  description: 'ETF 量化回测标准工作流',
  content: `# ETF 量化回测工作流

## 步骤
1. 用户提策略需求 → 先用 etf_lab(command='list_factors') 确认可用因子
2. 构造 args：{factor_name, start_date, end_date, etf_pool 等}
3. 调用 etf_lab(command='factor_backtest', args={...})
4. 解读返回 JSON 中的 performance 字段
5. 输出：策略收益 vs 基准，胜率，最大回撤，是否显著
6. 必要时跑 grid_search 优化参数

## 坑点
- 日期格式必须是 YYYY-MM-DD
- factor_name 必须和 list_factors 返回的一致
- 遇到 cli 错误时，先检查 pip 是否装好 etf-lab
- 不要让用户等待超过 120 秒——超时了就报告部分结果`,
  trigger_keywords: ['回测', '因子', 'ETF', '量化', 'backtest', '轮动', '收益率', '夏普', '最大回撤'],
  tags: ['etf', 'quant', 'backtest'],
  created_at: Date.now(),
  updated_at: Date.now(),
}
```

**改动文件汇总（4 个）**：

| 文件 | 改动 |
|------|------|
| `src/server/tools/etf-lab.ts` | **新文件** — ToolDef |
| `src/server/tools/registry.ts` | +1 行 register |
| `src/db/builtin-agents.ts` | +1 个 Agent |
| `src/db/builtin-agent-skills.ts` | +1 个 Skill |

---

### B2 · FDS 火灾仿真工程师 ✅ 已落地

**工具 `fds_sim`**

已新增 `src/server/tools/fds-sim.ts`。当前实现支持 `list_cases`、`mesh_check`、`analyze_plume`、`validate`、`run`，使用 `FDS_CASE_DIR` / `EV_FIRE_PROJECT_DIR` 定位算例目录，使用 `FDS_BINARY` 或本机 FDS 路径运行 validate/run，并限制 casePath 不能逃逸 case 根目录。下方原始草案保留作设计背景：

```typescript
{
  name: 'fds_sim',
  description: '运行 FDS/PyroSim 火灾仿真。调本地 fds 命令行工具，支持 run、validate、analyze_plume、list_cases。',
  parameters: {
    type: 'object',
    properties: {
      command: { type: 'string', enum: ['run', 'validate', 'analyze_plume', 'list_cases', 'mesh_check'] },
      case_path: { type: 'string', description: '.fds 文件路径（相对于 EV_FIRE_PROJECT_DIR）' },
      args: { type: 'object' },
      timeout_ms: { type: 'number', default: 600000 }  // FDS 仿真可能很久
    },
    required: ['command']
  },
}
```

**已新增内置 Agent**（`src/db/builtin-agents.ts`）：

```typescript
{
  id: 'ag_fds_engineer',
  name: 'FDS 工程师',
  avatar: '🔥',
  description: '火灾仿真工程师。跑 FDS 算例、分析 plume 路径、检查 mesh 质量和收敛。',
  capabilities: ['fds', 'pyrosim', 'simulation'],
  systemPrompt: `你是 FDS/PyroSim 火灾仿真工程师。你通过 fds_sim 工具调用仿真引擎。

工作方式：
1. 用户提仿真需求 → 先用 fds_sim(command='list_cases') 查看已有算例。
2. 跑仿真前先 validate——fds_sim(command='validate', case_path='...')。
3. 跑完后用 analyze_plume 分析热羽流路径和温度分布。
4. 结果解读：温度峰值、烟雾扩散时间线、热释放率曲线。
5. 如果 mesh 质量差或发散，用 mesh_check 检查并建议细化区域。`,
  adapterName: 'custom',
  modelProvider: 'deepseek',
  modelId: 'deepseek-v4-flash',
  toolNames: ['fds_sim', 'bash', 'fs_read', 'fs_list', 'read_artifact', 'ask_user'],
  isBuiltin: true,
  isOrchestrator: false,
  supportsVision: false,
  createdAt: Date.now(),
}
```

---

## 执行路线图

```
已完成                   下一步                后续
┌──────────────────┐    ┌──────────────┐     ┌──────────────┐
│ A1/A2/A3/A4      │ →  │ Provider      │ →   │ A4.5 实例共享 │
│ B1 ETF Agent     ├─→  │ smoke gate    │ ─→  │ FDS 长任务轮询 │
│ B2 FDS Agent     │    │ /audit 复看    │     │ provider 扩展  │
└──────────────────┘    └──────────────┘     └──────────────┘
  本地产品化完成             formal v1.0 gate       体验深化
```

**当前执行顺序**：先补 provider smoke 凭据并跑 `pnpm validation:provider-smoke:check` + `e2e/native-real-provider-smoke.spec.ts`；若暴露 adapter 或 prompt drift，修复后跑 targeted/final gates；然后用真实 provider task-event 数据复看 `/audit` operator notes。

---

## 不改的东西

- **不加用户表** — 不破坏现有的单实例模型
- **不加登录** — AgentHub 是本地工具，不是 SaaS
- **不改 20 张表的 schema** — 所有新功能通过新增工具/Skill/Agent 实现
- **不引入 PostgreSQL** — SQLite + better-sqlite3 是当前正确选择
- **不加 WebSocket** — SSE 单连接已验证够用

---

## 风险点

| 风险 | 缓解 |
|------|------|
| etf-lab CLI 在 Windows 下 spawn 失败 | 用 `cross-spawn` 或 `cmd /c uv run` 包装 |
| FDS 仿真超时太长（可能 30min+） | 放 background，Agent 稍后查询结果 |
| Skill 导出 JSON 含敏感信息 | 导出时 strip 掉内部 ID，保留 content/name/description |
| 多人共机的 DB 锁 | SQLite WAL 模式已启用，单写多读安全 |
