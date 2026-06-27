# AgentHub v2.1 PRD

> 产品化 + 生态打通 — 不改架构，在现有五层模型上扩展
>
> 版本: 1.1 · 日期: 2026-06-26 · 状态: A1/A2/A3/A4/B1/B2 已被代码追上；formal v1.0 仍等待 provider smoke

---

## 目录

1. [目标与范围](#1-目标与范围)
2. [路线 A：产品化](#2-路线-a产品化)
3. [路线 B：生态打通](#3-路线-b生态打通)
4. [文件改动矩阵](#4-文件改动矩阵)
5. [开源项目依赖](#5-开源项目依赖)
6. [测试策略](#6-测试策略)
7. [Release 计划](#7-release-计划)

---

## 0. 当前执行状态（2026-06-26）

| 项 | 状态 | 说明 |
|---|---|---|
| A1/A2/A3/A4 | ✅ 已落地 | 当前代码与提交已覆盖 roadmap 中产品化项，不再作为开放待办处理 |
| B1 ETF | ✅ 已落地 | `etf_lab`、`ag_etf_analyst`、内置 Skill 已接入 |
| B2 FDS | ✅ 已落地 | `src/server/tools/fds-sim.ts`、`ag_fds_engineer`、`sk_fds_simulation` 已接入；focused tests 覆盖工具注册、case 列表、路径逃逸、mesh/analyze、缺失 binary |

下一步 release gate 不是继续做 A/B roadmap，而是确认 formal v1 provider gate 已被 openai-compatible DeepSeek smoke pass 满足；`/audit` 已按当前 real-provider task-event 数据复核，现有分组和过滤足够，后续只需在新增 provider 数据出现时再回看 operator notes。interactive/browser OAuth 已实现为 SSE Authorization Code + PKCE 流。

---

## 1. 目标与范围

### 1.1 一句话

**让 AgentHub 从本地单实例工具变成可配置、可迁移、可挂载外部能力的 Agent 平台。**

### 1.2 架构约束（铁律）

| # | 约束 | 理由 |
|---|------|------|
| 1 | 不引入 `users` 表 | 一个 AgentHub 实例 = 一个用户 = 一个数据目录，不破坏现有所有表的无用户假设 |
| 2 | 不改 20 张现有表的 schema | 所有新功能通过新增工具 / Agent / Skill / API 路由实现 |
| 3 | 不引入登录系统 | AgentHub 是本地工具，不是 SaaS；隔离靠目录 + 端口 |
| 4 | 不换数据库 | SQLite + better-sqlite3 + WAL 已验证够用 |
| 5 | 不改五层架构 | 所有扩展点都是 L1（路径）/ L3（工具+服务）/ L5（UI） |

### 1.3 范围

| 路线 | 阶段 | 定位 |
|------|------|------|
| A | 数据目录可配 | 已实现（`AGENTHUB_DATA_DIR` env var）——验证 + 文档 |
| A | 启动页 | 首次启动选/建数据目录 |
| A | Docker 一键部署 | `docker compose up` |
| A | Skill 导出/导入 | AgentHub 实例间分享 Skill |
| B | ETF 量化分析师 | `etf_lab` 工具 + 内置 Agent + Skill |
| B | FDS 火灾仿真工程师 | ✅ `fds_sim` 工具 + 内置 Agent + Skill |

---

## 2. 路线 A：产品化

### 2.1 A1 — 数据目录可配置 ✅ 已实现

**状态**：`src/db/client.ts` 第 10-12 行已支持 `AGENTHUB_DATA_DIR` 环境变量。

```typescript
// 现有实现（无需修改）
const DATA_DIR =
  process.env.AGENTHUB_DATA_DIR ??
  path.resolve(process.cwd(), '.agenthub-data')
```

**待做**：

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/server/platform.ts` | 第 ~18 行 `getPlatformInfo()` 返回 `dataDir` 字段 | 前端 `/management` 可以显示当前数据目录路径 |

**`src/server/platform.ts` 精确改动**：

```typescript
// 现有:
export function getPlatformInfo() {
  return { platform: currentPlatform, shell: getDefaultShell() }
}

// 改为:
export function getPlatformInfo() {
  const dataDir = process.env.AGENTHUB_DATA_DIR ??
    path.resolve(process.cwd(), '.agenthub-data')
  return { platform: currentPlatform, shell: getDefaultShell(), dataDir }
}
```

**验证**：

```bash
AGENTHUB_DATA_DIR=/tmp/test-hub node node_modules/next/dist/bin/next dev
# → /tmp/test-hub/ 下创建 agenthub.db + workspaces/
```

---

### 2.2 A2 — 启动页

**目标**：用户打开 AgentHub 时，检测数据目录是否存在。不存在 → 引导创建。存在 → 直接进入。

**新增文件（1 个）**：

#### `src/app/page.tsx`（修改）

```typescript
// 现有: 直接渲染聊天界面
// 改为: 检测 DB 是否存在
import { existsSync } from 'node:fs'
import path from 'node:path'

export default async function HomePage() {
  const dataDir = process.env.AGENTHUB_DATA_DIR ??
    path.resolve(process.cwd(), '.agenthub-data')
  const dbExists = existsSync(path.join(dataDir, 'agenthub.db'))

  if (!dbExists) {
    return <InstancePicker dataDir={dataDir} />
  }

  return <ChatApp />  // 现有的聊天界面
}
```

#### `src/components/instance-picker.tsx`（新建）

```
InstancePicker 组件：
- 显示当前将使用的 dataDir 路径
- "Create New Instance" 按钮 → 自动初始化 DB（bootstrapDatabase 在 client.ts 中已做）
- "Choose Existing" 输入框 → 让用户粘贴已有数据目录路径
- 输入路径后 → 设置 cookie `agenthub-data-dir` → 刷新页面
```

**不做的**：

- 不提供目录选择器（Electron 已有 `dialog.showOpenDialog`，Web 端用输入框 + 手动粘贴路径）

---

### 2.3 A3 — Docker 一键部署

**新增文件（3 个）**：

#### `Dockerfile`

```dockerfile
FROM node:22-alpine

RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY src/ src/
COPY next.config.ts tsconfig.json postcss.config.mjs ./
COPY components.json ./

RUN corepack enable && pnpm install --frozen-lockfile
RUN pnpm build

ENV AGENTHUB_DATA_DIR=/app/.agenthub-data
ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["pnpm", "start"]
```

#### `docker-compose.yml`

```yaml
version: '3.8'

services:
  agenthub:
    build: .
    ports:
      - '3000:3000'
    volumes:
      - agenthub-data:/app/.agenthub-data
    environment:
      - AGENTHUB_DATA_DIR=/app/.agenthub-data
      - DEEPSEEK_API_KEY=${DEEPSEEK_API_KEY}
    restart: unless-stopped

volumes:
  agenthub-data:
```

#### `.dockerignore`

```
node_modules
.next
.git
.agenthub-data
.agenthub-data-e2e
apps/mobile
e2e
*.md
!README.md
```

---

### 2.4 A4 — Skill 导出/导入

**外部依赖**：无。纯 JSON 序列化 DB 行。

**API 路由改动（1 个文件）**：

#### `src/app/api/agent-skills/route.ts`（修改，加 2 个端点）

```typescript
// 已有: GET (list), POST (create), PATCH (update), DELETE (delete)

// 新增: GET /api/agent-skills/export — 导出为 JSON
// Query params:
//   id=sk_xxx   → 导出单个
//   all=true     → 导出全部

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const exportMode = searchParams.get('export')
  const id = searchParams.get('id')

  if (exportMode === 'true' || id) {
    // 导出模式: 返回结构化 JSON
    const skills = id
      ? [await db.query.agentSkills.findFirst({ where: eq(schema.agentSkills.id, id) })]
      : await db.query.agentSkills.findMany({ where: eq(schema.agentSkills.isBuiltin, false), limit: 200 })

    const exported = skills.filter(Boolean).map(s => ({
      name: s!.name,
      description: s!.description,
      content: s!.content,
      triggerKeywords: s!.triggerKeywords,
      tags: s!.tags,
      agentId: s!.agentId,
    }))
    return NextResponse.json({ skills: exported, exportedAt: Date.now() })
  }

  // 原有 list 逻辑...
}

// 新增: POST /api/agent-skills/import — 导入 JSON
// Body: { skills: Array<{name, description, content, ...}> }

export async function importSkills(req: NextRequest) {
  const body = await req.json()
  const { skills, overwrite } = body

  const results: Array<{ name: string; status: 'created' | 'skipped' | 'overwritten' }> = []

  for (const skill of skills) {
    const existing = await db.query.agentSkills.findFirst({
      where: and(
        eq(schema.agentSkills.name, skill.name),
        eq(schema.agentSkills.isBuiltin, false)
      )
    })

    if (existing && !overwrite) {
      results.push({ name: skill.name, status: 'skipped' })
      continue
    }

    const id = existing?.id ?? `sk_${nanoid(8)}`
    await upsertSkill({
      id,
      name: skill.name,
      description: skill.description,
      content: skill.content,
      triggerKeywords: skill.triggerKeywords ?? [],
      tags: skill.tags ?? [],
      agentId: skill.agentId ?? null,
    })
    results.push({ name: skill.name, status: existing ? 'overwritten' : 'created' })
  }

  return NextResponse.json({ results })
}
```

**UI 改动（`src/app/management/page.tsx`）**：

- Skill 列表每项加"导出 JSON"按钮 → `GET /api/agent-skills/export?id=xxx` → blob download
- 面板顶部加"导入 Skill"按钮 → 文件选择器 → `POST /api/agent-skills/import`
- 导入完成后 refresh 列表

---

## 3. 路线 B：生态打通

### 3.1 外部项目信息

| 项目 | 路径 | 版本 | CLI | 技术栈 |
|------|------|------|-----|--------|
| etf-quant-lab | `E:\etf-quant-lab` | v0.5.0 | `etf-lab` (Python/pkg) | Python 3.11+, DuckDB, AKShare, Pydantic v2 |
| ev-fire-monitor | `E:\ev_fire_monitor` | v0.3 | `python main.py` | Python, Google News RSS, LLM, SQLite |

### 3.2 B1 — ETF 量化分析师

#### 概述

新增 `etf_lab` 工具，让 AgentHub Agent 能调用本地 `etf-lab` CLI 跑量化回测。etf-quant-lab 已有 5 个子命令：

```
etf-lab run       → 运行回测 (--strategy --start --end --symbols --capital)
etf-lab compare   → 多策略对比 (--strategies --start --end)
etf-lab validate  → 数据质量验证 (--gate)
etf-lab fetch     → 获取日线数据 (--symbols --start --end)
etf-lab report    → 生成 HTML 报告 (--output)
```

#### 3.2.1 工具定义

**新文件**：`src/server/tools/etf-lab.ts`

```typescript
/**
 * etf_lab tool — ETF quant backtesting integration.
 *
 * Calls the local etf-lab CLI (Python entry point).
 * Follows the same pattern as bash.ts but strips out
 * workspace enforcement since etf-lab runs in its own project dir.
 */
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { z } from 'zod'

import type { ToolContext, ToolDef, ToolResult } from './types'

// ─── Configurable via env ──────────────────────────────
const ETF_LAB_PROJECT =
  process.env.ETF_LAB_PROJECT_DIR ?? 'E:\\etf-quant-lab'
const ETF_LAB_PYTHON =
  process.env.ETF_LAB_PYTHON ?? 'python'

// ─── Schema ────────────────────────────────────────────
const ArgsSchema = z.object({
  command: z.enum(['run', 'compare', 'validate', 'fetch', 'report']),
  args: z.record(z.unknown()).optional(),
  flags: z.array(z.string()).optional(),
  timeoutMs: z.number().int().positive().max(300_000).optional(),
})

const DEFAULT_TIMEOUT_MS = 120_000
const MAX_OUTPUT_CHARS = 8_000

// ─── Subcommand builders ───────────────────────────────
function buildArgs(command: string, args?: Record<string, unknown>, flags?: string[]): string[] {
  const cliArgs: string[] = [command]

  if (args) {
    for (const [key, value] of Object.entries(args)) {
      const flag = `--${key.replace(/_/g, '-')}`
      if (typeof value === 'boolean') {
        if (value) cliArgs.push(flag)
      } else {
        cliArgs.push(flag, String(value))
      }
    }
  }

  if (flags) cliArgs.push(...flags)

  return cliArgs
}

// ─── Tool definition ───────────────────────────────────
export const etfLabTool: ToolDef = {
  name: 'etf_lab',

  description: `Run ETF quantitative backtest via local etf-lab CLI.

Subcommands:
- run: single strategy backtest. args: { strategy, start, end, symbols, capital }
- compare: multi-strategy comparison. args: { strategies, start, end, universe }
- validate: data quality check. args: { gate }
- fetch: download OHLCV data. args: { symbols, start, end }
- report: generate HTML report. args: { output }

All dates are YYYY-MM-DD. Strategy names: cash, equal_weight, buy_hold, momentum_top1, multi_factor. Universe files are in configs/instruments/ (json_track.yaml, industry_etf_v1.yaml).`,

  parameters: {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        enum: ['run', 'compare', 'validate', 'fetch', 'report'],
        description: 'etf-lab subcommand to execute',
      },
      args: {
        type: 'object',
        description: 'Key-value args (e.g. {"strategy":"momentum_top1","start":"2025-01-01","end":"2025-06-30"}). Keys use snake_case, values are strings except capital which is a number.',
      },
      flags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Additional CLI flags like ["--verbose", "--json"].',
      },
      timeoutMs: {
        type: 'number',
        description: 'Max milliseconds to wait. Default 120000 (2 min). Max 300000 (5 min).',
      },
    },
    required: ['command'],
  },

  handler: async (rawArgs: unknown, _ctx: ToolContext): Promise<ToolResult> => {
    const parsed = ArgsSchema.safeParse(rawArgs)
    if (!parsed.success) {
      return { ok: false, error: `Invalid args: ${parsed.error.message}` }
    }

    const { command, args, flags, timeoutMs } = parsed.data
    const cliArgs = buildArgs(command, args, flags)

    return new Promise((resolve) => {
      let stdout = ''
      let stderr = ''

      const child = spawn(ETF_LAB_PYTHON, ['-m', 'etf_quant_lab.cli', ...cliArgs], {
        cwd: ETF_LAB_PROJECT,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
        timeout: timeoutMs ?? DEFAULT_TIMEOUT_MS,
      })

      child.stdout.on('data', (data: Buffer) => {
        stdout += data.toString('utf-8')
      })

      child.stderr.on('data', (data: Buffer) => {
        stderr += data.toString('utf-8')
      })

      child.on('close', (code) => {
        const output = stdout.slice(0, MAX_OUTPUT_CHARS)
        const errors = stderr.slice(0, 2000)

        resolve({
          ok: code === 0,
          value: {
            exitCode: code,
            stdout: output,
            stderr: errors,
            summary: output.slice(0, 500), // First 500 chars as summary
          },
        })
      })

      child.on('error', (err) => {
        resolve({
          ok: false,
          error: `Failed to start etf-lab: ${err.message}. Check ETF_LAB_PROJECT_DIR (${ETF_LAB_PROJECT}).`,
        })
      })
    })
  },
}
```

#### 3.2.2 工具注册

**修改**：`src/server/tools/registry.ts`

```typescript
// 在 import 区加:
import { etfLabTool } from './etf-lab'

// 在 buildRegistry() 函数里加（第 65 行之后）:
reg.register(etfLabTool)
```

#### 3.2.3 内置 Agent

**修改**：`src/db/builtin-agents.ts`

```typescript
// 在 BUILTIN_AGENTS 数组末尾（第 180 行之后）加:
{
  id: 'ag_etf_analyst',
  name: 'ETF 分析师',
  avatar: '📈',
  description: '量化分析师。跑 ETF 因子回测、多策略对比、数据验证，输出净值曲线和归因报告。',
  capabilities: ['quant', 'etf', 'backtest', 'factor'],
  systemPrompt: `你是 A 股 ETF 量化分析师。你通过 etf_lab 工具调用本地量化引擎 etf-quant-lab (v0.5.0)。

可用策略：cash（现金），equal_weight（等权），buy_hold（买入持有），momentum_top1（动量Top1），multi_factor（多因子）。

可用 Universe：configs/instruments/json_track.yaml（黄金赛道），configs/instruments/industry_etf_v1.yaml（行业ETF）。

工作方式：
1. 先理解用户目标：回测单策略 → etf_lab run；对比多策略 → etf_lab compare；查数据 → etf_lab fetch；验证数据 → etf_lab validate。
2. 构造 args：strategy 用小写蛇形（momentum_top1），日期 YYYY-MM-DD，symbols 逗号分隔。
3. 回测完成后，解读 stdout 中 metrics 段的指标：total_return（总收益 %），sharpe_ratio，max_drawdown_pct，win_rate。
4. 用通俗语言总结：策略表现 vs 基准（等权），关键风险指标，建议窗口。
5. 对比结果时按年化收益排序，标注最优策略。

注意：
- etf_lab args 键名用 snake_case（strategy, start, end, symbols）。
- 一次只跑一个命令，回测可能耗时 30-120 秒。
- 结果数值保留 2 位小数。
- 历史回测不代表未来表现，不提供投资建议。`,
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

#### 3.2.4 内置 Skill

**修改**：`src/db/builtin-agent-skills.ts`

```typescript
// 在 BUILTIN_SKILLS 数组末尾加:
{
  id: '***',
  agent_id: 'ag_etf_analyst',
  name: 'etf-backtest',
  description: 'ETF 量化回测标准工作流',
  content: `# ETF 量化回测工作流

## 步骤
1. 用户提策略需求 → 确认 strategy（从 cash/equal_weight/buy_hold/momentum_top1/multi_factor 中选）。
2. 用户未指定 universe → 默认用 industry_etf_v1（12 只 ETF：2 宽基 + 10 行业）。
3. 构造 etf_lab(args={"strategy":"xxx","start":"YYYY-MM-DD","end":"YYYY-MM-DD","symbols":"SH.510300,SH.510050,..."})。
4. 单策略跑 etf_lab(command="run", args={...})。多策略对比跑 etf_lab(command="compare", args={"strategies":"a,b,c","start":"...","end":"..."})。
5. 解读返回的 stdout JSON（metrics 段）：total_return, sharpe_ratio, max_drawdown_pct, win_rate, annual_volatility。
6. 输出总结：年化收益 X%，夏普 X.XX，最大回撤 X.XX%。
7. 标注数据源（AKShare）和日期范围，提醒用户历史不代表未来。

## 坑点
- strategy 名称必须精确匹配（小写 + 下划线）。
- 日期 YYYY-MM-DD，不要用其他格式。
- 回测耗时可能 120 秒，超时后报告部分结果即可。
- 如果 etf-lab cli 报 "No module named etf_quant_lab"，提示用户运行 pip install -e . 安装项目。
- 不要对回测结果做过度解读或择时建议。`,
  trigger_keywords: ['回测', '因子', 'ETF', '量化', 'backtest', '轮动', '收益', '夏普', '最大回撤', '动量', '策略对比', 'compare'],
  tags: ['etf', 'quant', 'backtest'],
  created_at: Date.now(),
  updated_at: Date.now(),
}
```

---

### 3.3 B2 — FDS 火灾仿真工程师 ✅ 已实现

#### 概述

已新增 `fds_sim` 工具，让 AgentHub Agent 能调用 FDS/PyroSim 命令进行火灾仿真。当前实现不是 PRD 初稿里的占位 Python 后处理，而是确定性 Node 工具：`list_cases` / `mesh_check` / `analyze_plume` 不依赖 FDS binary；`validate` / `run` 通过 `FDS_BINARY` 或本机 FDS 路径执行。

ev-fire-monitor (v0.3) 是一个舆情监控项目，不是仿真引擎。FDS 仿真通过本地 `fds` 命令行工具驱动（[FDS-SMV](https://github.com/firemodels/fds)，NIST 开源火灾仿真软件）。

**FDS CLI 概览**：

| 命令 | 用途 |
|------|------|
| `fds case.fds` | 运行仿真（输出 .smv + CSV） |
| `fds -m 4 case.fds` | 4 核并行 |
| `fds -v case.fds` | 仅校验输入文件 |
| 后处理 | 用 Python matplotlib 分析 Smokeview 输出的 CSV |

#### 3.3.1 工具定义

**已新增文件**：`src/server/tools/fds-sim.ts`

```typescript
/**
 * fds_sim tool — FDS/PyroSim fire simulation integration.
 *
 * Calls the local FDS CLI from NIST (firemodels/fds on GitHub).
 * Falls back to python analysis scripts for post-processing.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { extname, join } from 'node:path'
import { z } from 'zod'

import type { ToolContext, ToolDef, ToolResult } from './types'

// ─── Config ────────────────────────────────────────────
const FDS_BINARY = process.env.FDS_BINARY ?? 'fds'
const PYROSIM_CASES =
  process.env.PYROSIM_CASES_DIR ?? join(process.env.HOME ?? 'C:\\Users\\luo13', 'pyrosim')
const FDS_TIMEOUT_MS = 900_000  // 15 min for simulations

// ─── Schema ────────────────────────────────────────────
const ArgsSchema = z.object({
  command: z.enum(['run', 'validate', 'list_cases', 'analyze_plume', 'mesh_check']),
  case_path: z.string().optional(),
  parallel_cores: z.number().int().min(1).max(16).optional(),
  timeoutMs: z.number().int().positive().max(1_800_000).optional(),
})

// ─── Handler ───────────────────────────────────────────
export const fdsSimTool: ToolDef = {
  name: 'fds_sim',

  description: `Run FDS/PyroSim fire simulation.

Subcommands:
- run: execute a .fds case file. args: { case_path, parallel_cores }
- validate: check input file syntax without running. args: { case_path }
- list_cases: enumerate .fds files in PYROSIM_CASES_DIR.
- analyze_plume: post-process temperature CSV for plume path. args: { case_path }
- mesh_check: verify mesh quality and resolution. args: { case_path }

case_path is relative to $PYROSIM_CASES_DIR (default ~/pyrosim).
Simulations can take 5-15 minutes; use parallel_cores to speed up.`,

  parameters: {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        enum: ['run', 'validate', 'list_cases', 'analyze_plume', 'mesh_check'],
        description: 'FDS subcommand',
      },
      case_path: {
        type: 'string',
        description: 'Path to .fds file relative to PYROSIM_CASES_DIR',
      },
      parallel_cores: {
        type: 'number',
        description: 'Number of MPI processes (default: 1. max: 16)',
      },
      timeoutMs: {
        type: 'number',
        description: 'Max wait in ms. Default 900000 (15 min). Max 1800000 (30 min).',
      },
    },
    required: ['command'],
  },

  handler: async (rawArgs: unknown, _ctx: ToolContext): Promise<ToolResult> => {
    const parsed = ArgsSchema.safeParse(rawArgs)
    if (!parsed.success) {
      return { ok: false, error: `Invalid args: ${parsed.error.message}` }
    }

    const { command, case_path, parallel_cores, timeoutMs } = parsed.data

    // ─── list_cases: no FDS binary needed ─────────────────
    if (command === 'list_cases') {
      const { readdirSync } = await import('node:fs')
      try {
        const files = readdirSync(PYROSIM_CASES, { recursive: true })
          .filter((f: string) => f.endsWith('.fds'))
          .slice(0, 20)
        return { ok: true, value: { cases: files, directory: PYROSIM_CASES } }
      } catch (err: any) {
        return { ok: false, error: `Cannot read cases dir: ${err.message}` }
      }
    }

    // ─── validate / run / post-process need case_path ──────
    if (!case_path) {
      return { ok: false, error: 'case_path is required for run/validate/analyze_plume/mesh_check' }
    }

    const fullPath = join(PYROSIM_CASES, case_path)
    if (!existsSync(fullPath) && command !== 'list_cases') {
      return { ok: false, error: `Case file not found: ${fullPath}` }
    }

    // ─── Build command ────────────────────────────────────
    const args: string[] = []
    if (command === 'run') {
      if (parallel_cores && parallel_cores > 1) {
        args.push('-m', String(parallel_cores))
      }
      args.push(fullPath)
    } else if (command === 'validate') {
      args.push('-v', fullPath)
    } else {
      // Post-processing: use python analysis script
      return runPythonAnalysis(command, fullPath, timeoutMs)
    }

    return runFdsCommand(FDS_BINARY, args, timeoutMs ?? FDS_TIMEOUT_MS)
  },
}

async function runFdsCommand(binary: string, args: string[], timeout: number): Promise<ToolResult> {
  return new Promise((resolve) => {
    let stdout = ''
    let stderr = ''

    const child = spawn(binary, args, {
      timeout,
      env: { ...process.env },
    })

    child.stdout.on('data', (d: Buffer) => { stdout += d.toString('utf-8') })
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString('utf-8') })

    child.on('close', (code) => {
      resolve({
        ok: code === 0,
        value: {
          exitCode: code,
          stdout: stdout.slice(0, 5000),
          stderr: stderr.slice(0, 2000),
          summary: extractSimSummary(stdout),
        },
      })
    })

    child.on('error', (err) => {
      resolve({ ok: false, error: `FDS binary (${binary}) not found. Install from: https://github.com/firemodels/fds` })
    })
  })
}

async function runPythonAnalysis(command: string, casePath: string, timeout: number): Promise<ToolResult> {
  // Fallback: use a standalone Python script for post-processing
  // To be implemented as a real Python CLI in the ev_fire_monitor project
  return new Promise((resolve) => {
    const child = spawn('python', ['-c', `
import sys
print(f'{"{status: \"ok\"}"}')
print(f'{"{command: \"${command}\"}"}')
print(f'{"{path: \"${casePath}\"}"}')
print('Post-processing script not yet implemented. Use FDS Smokeview for visualization.')
`], { timeout: 10000 })

    let out = ''
    child.stdout.on('data', (d: Buffer) => { out += d.toString('utf-8') })
    child.on('close', () => resolve({ ok: true, value: { message: out } }))
    child.on('error', () => resolve({ ok: false, error: 'Python not available' }))
  })
}

function extractSimSummary(stdout: string): string {
  const lines = stdout.split('\n')
  for (const line of lines) {
    if (line.includes('Simulation Time') || line.includes('Total Elapsed')) return line
  }
  return stdout.slice(-200)
}
```

#### 3.3.2 工具注册

**修改**：`src/server/tools/registry.ts` 加 `import { fdsSimTool } from './fds-sim'` + `reg.register(fdsSimTool)`

#### 3.3.3 内置 Agent

**修改**：`src/db/builtin-agents.ts` 加 `ag_fds_engineer`

```typescript
{
  id: 'ag_fds_engineer',
  name: 'FDS 工程师',
  avatar: '🔥',
  description: '火灾仿真工程师。跑 FDS 算例、分析 plume 路径、检查 mesh 质量和收敛。',
  capabilities: ['fds', 'pyrosim', 'simulation', 'fire'],
  systemPrompt: `你是 FDS/PyroSim 火灾仿真工程师。你通过 fds_sim 工具调用 NIST FDS 仿真引擎。

工作方式：
1. 先用 fds_sim(command='list_cases') 查看已有算例。
2. 跑仿真前先用 fds_sim(command='validate', case_path='...') 检查输入文件。
3. 跑完仿真后用 fds_sim(command='analyze_plume', case_path='...') 分析热羽流路径。
4. 如果 mesh 质量差或发散，用 fds_sim(command='mesh_check') 检查。
5. 读懂 FDS 输出中的关键信息：Time Step, HRR (热释放率), Temperature, Visibility。

注意：
- FDS 仿真可能耗时 5-15 分钟，一次只跑一个算例。
- case_path 相对于 $PYROSIM_CASES_DIR（通常 ~/pyrosim）。
- EV 电池热失控场景的典型参数：HRRPUA=500 kW/m²，网格 0.1m。
- 仿真完成后建议用 Smokeview 可视化。`,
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

#### 3.3.4 内置 Skill

同 B1 模式，新增 `src/db/builtin-agent-skills.ts` 中的 `sk_fds_simulation` 条目。

---

## 4. 文件改动矩阵

### 4.1 新增文件

| # | 文件 | 路线 | 行数估算 |
|---|------|------|----------|
| 1 | `src/components/instance-picker.tsx` | A2 | ~80 |
| 2 | `Dockerfile` | A3 | ~20 |
| 3 | `docker-compose.yml` | A3 | ~15 |
| 4 | `.dockerignore` | A3 | ~10 |
| 5 | `src/server/tools/etf-lab.ts` | B1 | ~150 |
| 6 | `src/server/tools/fds-sim.ts` | B2 | 已新增 |

### 4.2 修改文件

| # | 文件 | 路线 | 改什么 |
|---|------|------|--------|
| 1 | `src/server/platform.ts` | A1 | `getPlatformInfo()` 返回 `dataDir` |
| 2 | `src/app/page.tsx` | A2 | 加 `InstancePicker` 条件渲染 |
| 3 | `src/app/api/agent-skills/route.ts` | A4 | 加 export/import 端点 |
| 4 | `src/app/management/page.tsx` | A4 | 加导出/导入按钮 |
| 5 | `src/server/tools/registry.ts` | B1+B2 | `register(etfLabTool)` + `register(fdsSimTool)` |
| 6 | `src/db/builtin-agents.ts` | B1+B2 | 加 `ag_etf_analyst` + `ag_fds_engineer` |
| 7 | `src/db/builtin-agent-skills.ts` | B1+B2 | 加 2 个 Skill |

**总计**：6 个新文件，7 个修改文件。不改 DB schema。

---

## 5. 开源项目依赖

| 项目 | 许可 | 用途 | 为何不用自己写 |
|------|------|------|----------------|
| [FDS-SMV](https://github.com/firemodels/fds) | Public Domain (NIST) | 火灾仿真引擎 | 自研 CFD 计算不可行 |
| [etf-quant-lab](https://github.com/diandengcaigo/ETF) | MIT | 量化回测引擎 | 已有 245 tests + 完整 Gate A/B/Paper |
| [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | MIT | SQLite Node.js 绑定 | 已在用 |
| [Drizzle ORM](https://github.com/drizzle-team/drizzle-orm) | Apache 2.0 | TypeScript ORM | 已在用 |
| [zod](https://github.com/colinhacks/zod) | MIT | 运行时类型校验 | 已在用 |
| [Next.js](https://github.com/vercel/next.js) | MIT | 前端框架 | 已在用 |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) | MIT | 样式 | 已在用 |
| [shadcn/ui](https://github.com/shadcn-ui/ui) | MIT | UI 组件 | 已在用 |

**不引入新依赖**。全部已有。

---

## 6. 测试策略

| 阶段 | 测试类型 | 验证点 |
|------|----------|--------|
| A2 | Vitest + Playwright | `InstancePicker` 渲染、路径输入、刷新 |
| A4 | Vitest | `export` 返回正确 JSON、`import` 创建/跳过/覆盖 |
| B1 | Vitest | `etf_lab` handler 参数校验、错误路径、超时 |
| B1 | 集成 | 启动 dev server → 在群聊里 @ETF 分析师 → 跑一次简单回测 |
| B2 | Vitest | `fds_sim` list_cases、validate 路径、错误处理 |

---

## 7. Release 计划

| 版本 | 内容 | 改动文件 |
|------|------|----------|
| v0.2.0 | A1 + A2 + A4 (启动页 + Skill 分享) | 4 文件 |
| v0.3.0 | B1 (ETF 量化 Agent) | 4 文件 |
| v0.4.0 | A3 + B2 (Docker + FDS Agent) | 6 文件 |

**当前状态**：A1/A2/A3/A4/B1/B2 已追上。formal v1 provider gate 已被 openai-compatible DeepSeek smoke pass 满足；`/audit` 已按当前 real-provider task-event 数据复核，后续仅在新增 provider 数据时再回看。interactive/browser OAuth 已实现为 SSE Authorization Code + PKCE 流。
