# AgentHub v2.1 PRD · 深化版

> 每条需求精确到函数签名、参数、错误处理、测试用例
>
> 版本: 2.1 · 日期: 2026-06-26 · 状态: A1/A2/A3/A4/B1/B2 已由当前代码追上；formal v1.0 仍等待 provider smoke

---

## 目录

1. [A1 · 数据目录可配](#a1--数据目录可配)
2. [A2 · 启动页](#a2--启动页)
3. [A3 · Docker 部署](#a3--docker-部署)
4. [A4 · Skill 导出导入](#a4--skill-导出导入)
5. [B1 · ETF 量化分析师](#b1--etf-量化分析师)
6. [B2 · FDS 仿真 + 舆情监控 Agent](#b2--fds-仿真--舆情监控-agent)
7. [文件改动全矩阵](#文件改动全矩阵)
8. [测试计划](#测试计划)
9. [Release 里程碑](#release-里程碑)

---

## 当前执行状态（2026-06-26）

Roadmap 初稿中的 A1/A2/A3/A4/B1/B2 不再是开放待办：当前代码已实现这些产品化/生态项。B2 现在落点为 `fds_sim` + `ag_fds_engineer` + `sk_fds_simulation`，没有把 `ev_fire_monitor` 一并落入本轮工具集；舆情监控可作为后续独立工具再评估。

formal Native Multi-Agent v1.0 的 provider smoke gate 已由 2026-06-27 的 openai-compatible DeepSeek smoke pass 满足。若后续新增 provider smoke 暴露 adapter 或 prompt drift，再修复并重跑 targeted/final gates。`/audit` 已按当前 real-provider task-event 数据复核，现有分组和过滤足够，后续只需在新增 provider 数据出现时再回看 operator notes。interactive/browser OAuth 已实现为 SSE Authorization Code + PKCE 流，不再是 deferred。

---

## A1 · 数据目录可配

### 现状

`src/db/client.ts` 第 10-12 行已支持 `AGENTHUB_DATA_DIR`：

```typescript
const DATA_DIR =
  process.env.AGENTHUB_DATA_DIR ??
  path.resolve(process.cwd(), '.agenthub-data')
```

### 验证：A1 完成

```bash
# 测试用例
AGENTHUB_DATA_DIR=/tmp/test-hub node node_modules/next/dist/bin/next dev
# 预期: /tmp/test-hub/ 下创建 agenthub.db + workspaces/
# 预期: curl http://localhost:3000 → 200

# 无 env var → 用当前目录
node node_modules/next/dist/bin/next dev
# 预期: ./.agenthub-data/ 下创建
```

**不做额外改动**。`platform.ts` 的 `getPlatformInfo()` 暴露 `dataDir` 留到 A2 一起做。

---

## A2 · 启动页

### 问题

当前 `src/app/page.tsx` 直接用 `<ChatApp>`。首次启动时 `.agenthub-data/` 不存在 → `client.ts` 的 `bootstrapDatabase` 自动创建。但用户无感知，也不知道数据存哪了。

### 需求

1. 首次启动 → 显示启动页，告知数据目录路径，确认后初始化
2. 已有数据 → 直接进聊天（现状）
3. 已有数据 + 想切数据目录 → 路径输入框，重启生效

### 精确改动

#### `src/app/page.tsx`（重写）

```typescript
// 整个文件替换为:
import { existsSync } from 'node:fs'
import path from 'node:path'
import { cookies } from 'next/headers'
import ChatApp from '@/components/chat-app'  // 现有聊天主组件
import { InstancePicker } from '@/components/instance-picker'

export default async function HomePage() {
  const dataDir = process.env.AGENTHUB_DATA_DIR ??
    path.resolve(process.cwd(), '.agenthub-data')
  const dbPath = path.join(dataDir, 'agenthub.db')
  const dbExists = existsSync(dbPath)

  if (!dbExists) {
    return <InstancePicker dataDir={dataDir} isFirstRun={true} />
  }

  return <ChatApp />
}
```

#### `src/components/instance-picker.tsx`（新建）

```typescript
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Database, FolderOpen, Loader2 } from 'lucide-react'

interface Props {
  dataDir: string
  isFirstRun: boolean
}

export function InstancePicker({ dataDir, isFirstRun }: Props) {
  const [customPath, setCustomPath] = useState('')
  const [status, setStatus] = useState<'idle' | 'creating' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  async function handleCreate() {
    setStatus('creating')
    try {
      // 调 API 触发 bootstrap
      const res = await fetch('/api/instance/init', { method: 'POST' })
      if (!res.ok) throw new Error(await res.text())
      window.location.reload()
    } catch (err: any) {
      setStatus('error')
      setErrorMsg(err.message)
    }
  }

  async function handleUseExisting() {
    if (!customPath.trim()) return
    setStatus('creating')
    try {
      // 存到 cookie，刷新后 client.ts 会读 AGENTHUB_DATA_DIR
      document.cookie = `agenthub-data-dir=${encodeURIComponent(customPath.trim())};path=/`
      window.location.reload()
    } catch (err: any) {
      setStatus('error')
      setErrorMsg(err.message)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md space-y-6 rounded-lg border p-8">
        <div className="text-center">
          <Database className="mx-auto size-10 text-muted-foreground" />
          <h1 className="mt-3 text-xl font-semibold">
            {isFirstRun ? 'Welcome to AgentHub' : 'Choose Instance'}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isFirstRun
              ? 'Set up your first AgentHub instance.'
              : 'Select an existing data directory or create a new one.'}
          </p>
        </div>

        <div className="rounded-md border bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">Data directory</p>
          <code className="mt-1 block text-sm break-all">{dataDir}</code>
        </div>

        {status === 'error' && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {errorMsg}
          </div>
        )}

        <div className="space-y-3">
          <Button
            className="w-full"
            onClick={handleCreate}
            disabled={status === 'creating'}
          >
            {status === 'creating' ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            {isFirstRun ? 'Initialize Instance' : 'Create New Instance'}
          </Button>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <FolderOpen className="size-3" />
              Or use an existing data directory
            </label>
            <Input
              placeholder="C:\Users\luo13\.agenthub-data"
              value={customPath}
              onChange={(e) => setCustomPath(e.target.value)}
            />
            <Button
              variant="outline"
              className="w-full"
              onClick={handleUseExisting}
              disabled={!customPath.trim() || status === 'creating'}
            >
              Use This Directory
            </Button>
          </div>
        </div>
      </div>
    </main>
  )
}
```

#### `src/app/api/instance/init/route.ts`（新建）

```typescript
import { NextResponse } from 'next/server'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { db, sqlite } from '@/db/client'

export async function POST() {
  const dataDir = process.env.AGENTHUB_DATA_DIR ??
    path.resolve(process.cwd(), '.agenthub-data')
  const dbPath = path.join(dataDir, 'agenthub.db')

  if (existsSync(dbPath)) {
    return NextResponse.json({ existed: true })
  }

  // bootstrapDatabase 已在 client.ts 模块加载时执行（CREATE TABLE IF NOT EXISTS）
  // 此处只是确认并返回
  return NextResponse.json({ created: true, dataDir, dbPath })
}
```

### 状态机

```
首次启动 (dbExists=false)
  → 显示 InstancePicker (isFirstRun=true)
  → 用户点 "Initialize Instance"
  → POST /api/instance/init
  → 刷新 → dbExists=true → 进 ChatApp

已有数据 (dbExists=true)
  → 直接进 ChatApp

想切数据目录
  → 浏览器访问 /?reset
  → 清 cookie → 显示 InstancePicker
  → 粘贴路径 → 设 cookie → 刷新 → 加载新实例
```

---

## A3 · Docker 部署

### 前置条件

A1 已实现（`AGENTHUB_DATA_DIR` 已生效）。

### 文件清单

#### `Dockerfile`（根目录）

```dockerfile
FROM node:22-alpine

RUN apk add --no-cache python3 make g++ curl

WORKDIR /app

# pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Deps first for caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

# Source
COPY src/ src/
COPY next.config.ts tsconfig.json postcss.config.mjs components.json ./

# Build
RUN pnpm build

ENV NODE_ENV=production
ENV PORT=3000
ENV AGENTHUB_DATA_DIR=/app/.agenthub-data

EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s \
  CMD curl -f http://localhost:3000 || exit 1

CMD ["pnpm", "start"]
```

#### `docker-compose.yml`（根目录）

```yaml
services:
  agenthub:
    build: .
    ports:
      - '${PORT:-3000}:3000'
    volumes:
      - agenthub-data:/app/.agenthub-data
    environment:
      - AGENTHUB_DATA_DIR=/app/.agenthub-data
      - DEEPSEEK_API_KEY=${DEEPSEEK_API_KEY:-}
      - OPENAI_API_KEY=${OPENAI_API_KEY:-}
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY:-}
      - AGENTHUB_REAL_SMOKE_PROVIDER=${AGENTHUB_REAL_SMOKE_PROVIDER:-}
    restart: unless-stopped

  # 可选：etf-lab sidecar（如果要在容器里跑回测）
  etf-lab:
    image: python:3.11-slim
    volumes:
      - etf-data:/data
    command: python -m etf_quant_lab.cli --help
    profiles:
      - quant

volumes:
  agenthub-data:
  etf-data:
```

#### `.dockerignore`（根目录）

```
node_modules
.next
.git
.agenthub-data
.agenthub-data-e2e
apps
e2e
scripts
*.md
!README.md
.env.local
.env
```

---

## A4 · Skill 导出/导入

### 问题

用户创建的 Skill 存在 SQLite 里。想分享给其他 AgentHub 实例 → 没有导出机制。

### API 契约

#### `GET /api/agent-skills?export=true`

```typescript
// Response body
{
  "skills": [
    {
      "name": "prd-writing",
      "description": "PRD 标准模板",
      "content": "# PRD 写作...\n\n## 步骤\n1. ...",
      "triggerKeywords": ["PRD", "产品需求"],
      "tags": ["pm", "writing"],
      "agentId": "ag_pm_xiaohui"
    }
  ],
  "exportedAt": 1719312000000
}
```

**不导出字段**（避免跨实例冲突）：`id`, `isBuiltin`, `createdAt`, `updatedAt`, `useCount`, `version`

**导出范围**：只导出 `isBuiltin = false` 的 Skill（用户创建的）。

#### `POST /api/agent-skills/import`

```typescript
// Request body
{
  "skills": [...],  // 上述导出格式
  "overwrite": true  // true=覆盖同名, false=跳过(默认)
}

// Response
{
  "results": [
    { "name": "prd-writing", "status": "created" },
    { "name": "code-review", "status": "skipped" },
    { "name": "etf-backtest", "status": "overwritten" }
  ],
  "summary": { "created": 1, "skipped": 1, "overwritten": 1 }
}
```

**冲突检测**：按 `name + isBuiltin=false` 查重。同名 → 根据 `overwrite` 参数决定。

**错误处理**：

| 错误 | HTTP | 响应 |
|------|------|------|
| `skills` 字段缺失或不是数组 | 400 | `{ error: 'skills must be a non-empty array' }` |
| 单条 skill 缺 `name` 或 `content` | 400 | `{ error: 'Item 3: name and content are required' }` |
| DB 写入失败 | 500 | `{ error: 'Import partially failed', results: [...] }` |
| 全部成功（0 冲突） | 201 | `{ results, summary }` |
| 全部跳过 | 200 | `{ results, summary, note: 'All skills already exist' }` |

#### 完整 API 路由改动（合并到已有的 `agent-skills/route.ts`）

```typescript
// ===== 在 GET 函数开头加入 =====
export async function GET(req: NextRequest) {
  // 导出模式
  const { searchParams } = new URL(req.url)
  if (searchParams.get('export') === 'true') {
    return handleExport(searchParams)
  }
  // ... 原有 list 逻辑
}

async function handleExport(searchParams: URLSearchParams) {
  try {
    const id = searchParams.get('id')
    const skills = id
      ? [await db.query.agentSkills.findFirst({
          where: and(
            eq(schema.agentSkills.id, id),
            eq(schema.agentSkills.isBuiltin, false)
          )
        })]
      : await db.query.agentSkills.findMany({
          where: eq(schema.agentSkills.isBuiltin, false),
          limit: 200
        })

    const exported = skills.filter(Boolean).map(s => ({
      name: s!.name,
      description: s!.description,
      content: s!.content,
      triggerKeywords: s!.triggerKeywords,
      tags: s!.tags,
      agentId: s!.agentId,
    }))

    return NextResponse.json({ skills: exported, exportedAt: Date.now() })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

// ===== 新增 POST /api/agent-skills/import =====
// 注意: Next.js App Router 一个文件只能有一个 POST。
// 解决方案: 用路径区分 —— POST /api/agent-skills (create)
//                        POST /api/agent-skills/import (import)
// 或者: 在 POST handler 里检测 body.type
```

**路径拆分方案**：

```
POST /api/agent-skills            → create (已有)
POST /api/agent-skills/import     → import (新增)
```

新建 `src/app/api/agent-skills/import/route.ts`：

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db, schema } from '@/db/client'
import { eq, and } from 'drizzle-orm'
import { upsertSkill } from '@/server/skill-service'

const SkillItem = z.object({
  name: z.string().min(1).max(128),
  description: z.string().max(500).default(''),
  content: z.string().min(1),
  triggerKeywords: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  agentId: z.string().min(1).nullable().optional(),
})

const ImportBody = z.object({
  skills: z.array(SkillItem).min(1).max(50),
  overwrite: z.boolean().default(false),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = ImportBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'skills must be a non-empty array', issues: parsed.error.issues },
      { status: 400 }
    )
  }

  const results: Array<{ name: string; status: string }> = []
  let created = 0, skipped = 0, overwritten = 0

  for (const skill of parsed.data.skills) {
    try {
      const existing = await db.query.agentSkills.findFirst({
        where: and(
          eq(schema.agentSkills.name, skill.name),
          eq(schema.agentSkills.isBuiltin, false)
        )
      })

      if (existing && !parsed.data.overwrite) {
        results.push({ name: skill.name, status: 'skipped' })
        skipped++
        continue
      }

      await upsertSkill({
        id: existing?.id,
        name: skill.name,
        description: skill.description,
        content: skill.content,
        triggerKeywords: skill.triggerKeywords,
        tags: skill.tags,
        agentId: skill.agentId ?? null,
      })

      results.push({ name: skill.name, status: existing ? 'overwritten' : 'created' })
      if (existing) overwritten++ else created++
    } catch (err) {
      results.push({ name: skill.name, status: `failed: ${err}` })
    }
  }

  const status = created > 0 ? 201 : 200
  return NextResponse.json({ results, summary: { created, skipped, overwritten } }, { status })
}
```

### UI 改动（`management/page.tsx`）

在 Skill 列表每项加导出按钮：

```typescript
// 在 ItemList items 里为每个 skill 加:
{
  ...
  tertiaryActionLabel: 'Export JSON',
  tertiaryActionIcon: <Download className="size-3.5" />,
  onTertiaryAction: async () => {
    const res = await fetch(`/api/agent-skills?export=true&id=${skill.id}`)
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${skill.name}.agent-skill.json`
    a.click()
    URL.revokeObjectURL(url)
  },
}
```

面板顶部加导入按钮 → 文件选择器 → 读 JSON → `POST /api/agent-skills/import`。

---

## B1 · ETF 量化分析师

### 背景

etf-quant-lab (v0.5.0, MIT) 已有：

| 组件 | 说明 |
|------|------|
| CLI | `etf-lab` 5 个子命令（run/compare/validate/fetch/report） |
| 策略 | cash, equal_weight, buy_hold, momentum_top1, multi_factor |
| Universe | industry_etf_v1 (12 ETF), json_track (黄金赛道) |
| 数据 | AKShare + Tushare + LocalCSV, DuckDB 加速 |
| 测试 | 245 tests, ruff 0 errors |

### CLI 精确调用方式

etf-quant-lab 用 `setuptools` + `pyproject.toml`，CLI 入口：

```
# 方式 1: uv（推荐，自动处理 venv）
uv run etf-lab <subcommand> ...

# 方式 2: pip install -e . 之后
etf-lab <subcommand> ...

# 方式 3: 直接 python（需 PYTHONPATH）
python -c "import sys;sys.path.insert(0,'src');from etf_quant_lab.cli import main;main()" -- <subcommand> ...
```

**工具优先使用 uv**（etf-quant-lab 已配置 pyproject.toml，uv 支持）：

```typescript
const ETF_LAB_RUNNER = 'uv'  // 首选
const ETF_LAB_FALLBACK = 'python'
```

### 输出解析

etf-lab `run` 命令的 stdout 格式（从 `cli.py` 第 204-212 行确认）：

```
═══ Results: momentum_top1 ═══
  Final NAV:     3,466,235.00
  Total Return:      246.62%
  Ann. Return:        45.30%
  Ann. Volatility:    11.20%
  Sharpe Ratio:        2.12
  Max Drawdown:       -18.50%
  Trades:             24
```

etf-lab `compare` 命令的 stdout 格式（第 254-258 行）：

```
Comparing 3 strategies: ['cash', 'equal_weight', 'momentum_top1']
Period: 2024-01-01 → 2024-12-31 | Symbols: ['SH.510300', 'SH.510050']
Fetching data...
  Got 484 rows
  Running cash...
    Return: 0.00%, Sharpe: 0.00
  Running equal_weight...
    Return: 29.50%, Sharpe: 4.07
  Running momentum_top1...
    Return: 246.62%, Sharpe: 2.12

   strategy    total_return  sharpe  max_drawdown  trades
    cash            0.00     0.00        0.00       0
    equal_weight   29.50     4.07       -8.20      48
    momentum_top1 246.62     2.12      -18.50      24

✓ HTML report: artifacts/reports/comparison.html
```

### 工具定义（精确版）

```typescript
// src/server/tools/etf-lab.ts

/**
 * etf_lab tool — ETF quantification backtest via local etf-lab CLI.
 *
 * Calls etf-quant-lab v0.5.0 (Python).
 * Prefers `uv run` (auto venv), falls back to `python -m`.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

import type { ToolContext, ToolDef, ToolResult } from './types'

// ─── 环境变量 ───────────────────────────────────────
const ETF_LAB_CWD =
  process.env.ETF_LAB_PROJECT_DIR ?? 'E:\\etf-quant-lab'
const ETF_LAB_USE_UV =
  process.env.ETF_LAB_USE_UV !== 'false'

// ─── 参数 schema ────────────────────────────────────
const ArgsSchema = z.object({
  command: z.enum(['run', 'compare', 'validate', 'fetch', 'report']),
  args: z.record(z.string()).optional(),
  flags: z.array(z.string()).optional(),
  timeoutMs: z.number().int().min(10_000).max(300_000).optional(),
})

// ─── 策略枚举（与 cli.py strategy_map 同步）───────────
const VALID_STRATEGIES = new Set([
  'cash', 'equal_weight', 'buy_hold', 'momentum_top1', 'multi_factor',
])

// ─── Universe 路径（相对于 ETF_LAB_CWD）──────────────
const VALID_UNIVERSES: Record<string, string> = {
  'industry': 'configs/instruments/industry_etf_v1.yaml',  // 12 ETF
  'json_track': 'configs/instruments/json_track.yaml',       // 黄金赛道
}

// ─── 错误分类 ────────────────────────────────────────
type EtfLabError =
  | { code: 'PROJECT_NOT_FOUND'; path: string }
  | { code: 'UV_NOT_AVAILABLE'; try: string }
  | { code: 'PYTHON_NOT_AVAILABLE' }
  | { code: 'INVALID_STRATEGY'; given: string; valid: string[] }
  | { code: 'INVALID_UNIVERSE'; given: string; valid: string[] }
  | { code: 'CLI_ERROR'; stderr: string; exitCode: number | null }
  | { code: 'TIMEOUT'; ms: number }
  | { code: 'NO_DATA'; symbols: string }

function classifyError(err: unknown, context: Record<string, unknown>): EtfLabError {
  const msg = String(err)
  if (msg.includes('ENOENT')) return { code: 'PROJECT_NOT_FOUND', path: String(context.cwd) }
  if (msg.includes('ETIMEDOUT')) return { code: 'TIMEOUT', ms: Number(context.timeout) }
  return { code: 'CLI_ERROR', stderr: msg, exitCode: null }
}

// ─── 命令构建 ───────────────────────────────────────
function buildCliArgs(
  command: string,
  args: Record<string, string>,
  flags?: string[],
): string[] {
  const cliArgs: string[] = [command]

  for (const [key, value] of Object.entries(args)) {
    if (value === '' || value === undefined) continue
    const flag = `--${key.replace(/_/g, '-')}`
    cliArgs.push(flag, value)
  }

  if (flags) cliArgs.push(...flags)
  return cliArgs
}

// ─── 参数预校验 ─────────────────────────────────────
function validateArgs(command: string, args: Record<string, string>): string | null {
  // 策略名校验
  if ((command === 'run' || command === 'compare') && args.strategy) {
    const strategies = args.strategy.split(',').map(s => s.trim())
    for (const s of strategies) {
      if (!VALID_STRATEGIES.has(s)) {
        return `Unknown strategy: "${s}". Valid: ${[...VALID_STRATEGIES].join(', ')}`
      }
    }
  }

  // 日期格式
  for (const key of ['start', 'end']) {
    if (args[key] && !/^\d{4}-\d{2}-\d{2}$/.test(args[key])) {
      return `Invalid date: ${key}=${args[key]}. Use YYYY-MM-DD.`
    }
  }

  return null
}

// ─── 解析 stdout ────────────────────────────────────
interface EtfLabOutput {
  text: string
  metrics?: {
    totalReturn?: string
    sharpe?: string
    maxDrawdown?: string
    trades?: string
    nav?: string
  }
  table?: string
  reportPath?: string
}

function parseRunOutput(stdout: string): EtfLabOutput {
  const metrics: EtfLabOutput['metrics'] = {}
  const lines = stdout.split('\n')

  for (const line of lines) {
    const m = line.match(/^\s+(Total Return|Ann\. Return|Ann\. Volatility|Sharpe Ratio|Max Drawdown|Final NAV|Trades):\s+(.+)/)
    if (m) {
      const key = m[1].replace(/[. ]/g, '').replace('Ann', 'ann').toLowerCase()
      const value = m[2].trim()
      // 将 key 映射到简写
      if (key === 'totalreturn') metrics.totalReturn = value
      else if (key === 'sharperatio') metrics.sharpe = value
      else if (key === 'maxdrawdown') metrics.maxDrawdown = value
      else if (key === 'trades') metrics.trades = value
      else if (key === 'finalnav') metrics.nav = value
    }
  }

  // 检查 HTML 报告路径
  const reportMatch = stdout.match(/✓\s*(?:HTML report|Report):\s*(.+)/)
  const reportPath = reportMatch ? reportMatch[1].trim() : undefined

  return {
    text: stdout.slice(0, 6000),
    metrics: Object.keys(metrics).length > 0 ? metrics : undefined,
    reportPath,
  }
}

// ─── 主 handler ─────────────────────────────────────
export const etfLabTool: ToolDef = {
  name: 'etf_lab',

  description: [
    'ETF quantitative backtest. Calls etf-lab CLI (etf-quant-lab v0.5.0).',
    '',
    'Subcommands:',
    '  run     - Single strategy backtest. args: { strategy, start, end, symbols, capital }',
    '  compare - Multi-strategy comparison. args: { strategies, start, end, universe }',
    '  fetch   - Download OHLCV data. args: { symbols, start, end }',
    '  validate- Data quality validation. args: { gate }',
    '  report  - Generate HTML report. args: { output }',
    '',
    'Strategies: cash, equal_weight, buy_hold, momentum_top1, multi_factor',
    'Universes: industry (12 ETFs), json_track (gold track)',
    'Dates: YYYY-MM-DD. Symbols: comma-separated (SH.510300,SH.510050).',
  ].join('\n'),

  parameters: {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        enum: ['run', 'compare', 'fetch', 'validate', 'report'],
        description: 'etf-lab subcommand',
      },
      args: {
        type: 'object',
        description: 'Subcommand arguments. Keys in snake_case. Values as strings.',
      },
      flags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Extra flags like ["--verbose"].',
      },
      timeoutMs: {
        type: 'number',
        description: 'Max milliseconds. Default 120000 (2 min), max 300000 (5 min).',
      },
    },
    required: ['command'],
  },

  handler: async (rawArgs: unknown, _ctx: ToolContext): Promise<ToolResult> => {
    // 1. 解析参数
    const parsed = ArgsSchema.safeParse(rawArgs)
    if (!parsed.success) {
      return { ok: false, error: `Invalid args: ${parsed.error.errors.map(e => e.message).join('; ')}` }
    }

    const { command, args = {}, flags, timeoutMs } = parsed.data

    // 2. 预校验
    const validationError = validateArgs(command, args)
    if (validationError) {
      return { ok: false, error: validationError }
    }

    // 3. 检查项目目录
    if (!existsSync(ETF_LAB_CWD)) {
      return {
        ok: false,
        error: `etf-quant-lab project not found at ${ETF_LAB_CWD}. Set ETF_LAB_PROJECT_DIR env var.`,
      }
    }

    // 4. 构建 CLI 参数
    const cliArgs = buildCliArgs(command, args, flags)
    const timeout = timeoutMs ?? 120_000

    // 5. 尝试 uv run，失败则 python
    return tryRunWithUv(cliArgs, timeout)
  },
}

async function tryRunWithUv(
  cliArgs: string[],
  timeout: number,
): Promise<ToolResult> {
  if (ETF_LAB_USE_UV) {
    const result = await spawnAndCollect('uv', ['run', 'etf-lab', ...cliArgs], ETF_LAB_CWD, timeout)
    if (result.ok) return result

    // uv 失败 → 回退到 python
    if (result.value?.exitCode === 127 || result.value?.stderr?.includes('not found')) {
      const pythonResult = await spawnAndCollect(
        'python',
        ['-c', `import sys;sys.path.insert(0,'src');from etf_quant_lab.cli import main;main()`].concat(
          cliArgs.map(a => `'${a.replace(/'/g, "\\'")}'`)
        ),
        ETF_LAB_CWD,
        timeout,
      )
      if (pythonResult.ok) return pythonResult
      return {
        ok: false,
        error: `etf-lab not available. Tried 'uv run etf-lab' and 'python -m etf_quant_lab.cli'. Install: cd ${ETF_LAB_CWD} && pip install -e .`,
      }
    }
    return result
  }

  return spawnAndCollect('python', ['-m', 'etf_quant_lab.cli', ...cliArgs], ETF_LAB_CWD, timeout)
}

async function spawnAndCollect(
  binary: string,
  args: string[],
  cwd: string,
  timeout: number,
): Promise<ToolResult> {
  return new Promise((resolve) => {
    let stdout = ''
    let stderr = ''

    const child = spawn(binary, args, {
      cwd,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      timeout,
    })

    child.stdout.on('data', (d: Buffer) => {
      stdout += d.toString('utf-8')
    })

    child.stderr.on('data', (d: Buffer) => {
      stderr += d.toString('utf-8')
    })

    child.on('close', (code) => {
      const trimmed = stdout.slice(0, 6000)
      const parsed = parseRunOutput(trimmed)

      resolve({
        ok: code === 0,
        value: {
          exitCode: code,
          output: trimmed,
          errors: stderr.slice(0, 1000),
          ...parsed.metrics ? { metrics: parsed.metrics } : {},
          ...parsed.reportPath ? { reportPath: parsed.reportPath } : {},
        },
      })
    })

    child.on('error', (err) => {
      resolve({
        ok: false,
        error: classifyError(err, { cwd, timeout }).code === 'PROJECT_NOT_FOUND'
          ? `etf-lab project not found at ${cwd}. Check ETF_LAB_PROJECT_DIR.`
          : `etf-lab failed: ${err.message}`,
      })
    })
  })
}
```

### Agent + Skill 定义

同 PRD v1，精确写入 `builtin-agents.ts` 和 `builtin-agent-skills.ts`。

---

## B2 · FDS 仿真 Agent ✅ 已实现

### 当前实现边界

当前已落地的是 FDS/PyroSim 仿真工具与 Agent，不包含 PRD 草案中提到的 `ev_fire_monitor` 舆情监控工具。后者可作为后续独立生态工具处理，避免把舆情日报和仿真工程混成一个 release 阻塞项。

| 项目 | 路径 | 定位 | CLI |
|------|------|------|-----|
| ev-fire-monitor | `E:\ev_fire_monitor` | 舆情监控，日产日报 | `python main.py run` |
| FDS/PyroSim | `E:\pyrosim` | 火灾仿真 | `fds case.fds` |

**当前 `ag_fds_engineer` 工具集**：

```typescript
['fds_sim', 'bash', 'fs_read', 'fs_list', 'read_artifact', 'ask_user']
```

### 工具：`fds_sim`（仿真）

实现文件：`src/server/tools/fds-sim.ts`。支持 `list_cases`、`mesh_check`、`analyze_plume`、`validate`、`run`。`FDS_CASE_DIR` / `EV_FIRE_PROJECT_DIR` 定位 case 根目录；`FDS_BINARY` 显式配置时只使用该 binary；casePath 必须留在 case 根目录内。下方错误分类保留作未来增强参考：

#### 错误分类

```typescript
type FdsError =
  | { code: 'FDS_NOT_INSTALLED'; path: string }
  | { code: 'CASE_NOT_FOUND'; path: string }
  | { code: 'MESH_ERROR'; details: string }
  | { code: 'SIMULATION_DIVERGED'; timeStep: string }
  | { code: 'TIMEOUT'; elapsed: number }
  | { code: 'PERMISSION_DENIED'; path: string }
```

#### FDS 安装检测

```typescript
function findFdsBinary(): string | null {
  // 1. 环境变量
  if (process.env.FDS_BINARY) return process.env.FDS_BINARY

  // 2. Windows 默认安装路径
  const windowsPaths = [
    'C:\\Program Files\\FDS\\FDS6\\bin\\fds.exe',
    'C:\\Program Files (x86)\\FDS\\FDS6\\bin\\fds.exe',
  ]
  for (const p of windowsPaths) {
    if (existsSync(p)) return p
  }

  // 3. PATH
  return 'fds'  // fallback, will fail if not in PATH
}
```

### 工具 2：`ev_fire_monitor`（舆情监控）

**新文件**：`src/server/tools/ev-fire-monitor.ts`

```typescript
/**
 * ev_fire_monitor tool — EV fire incident news monitor.
 *
 * Calls ev-fire-monitor v0.3 Python pipeline.
 * Commands: run (collect + analyze + report), test-llm, init-db.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

import type { ToolDef, ToolResult } from './types'

const EV_FIRE_CWD =
  process.env.EV_FIRE_PROJECT_DIR ?? 'E:\\ev_fire_monitor'

const ArgsSchema = z.object({
  command: z.enum(['run', 'test_llm', 'reset_analysis', 'init_db']),
  forceAnalysis: z.boolean().optional(),
  timeoutMs: z.number().int().min(30_000).max(600_000).optional(),
})

export const evFireMonitorTool: ToolDef = {
  name: 'ev_fire_monitor',

  description: `Run the EV fire incident news monitoring pipeline.

Subcommands:
- run: collect news from Google/Bing/GDELT RSS, LLM analyze, generate daily report (Markdown + CSV).
  args: { forceAnalysis: true/false }
- test_llm: verify LLM connection and API key.
- reset_analysis: clear analysis/events/reports but keep raw items.
- init_db: initialize the SQLite database.

Output: The run command prints the path to the generated Markdown report and CSV file. The report contains structured analysis of each incident: vehicle model, location, cause, severity, source URL, timestamp.`,

  parameters: {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        enum: ['run', 'test_llm', 'reset_analysis', 'init_db'],
        description: 'ev-fire-monitor subcommand',
      },
      forceAnalysis: {
        type: 'boolean',
        description: 'Re-analyze cached raw items (default: false).',
      },
      timeoutMs: {
        type: 'number',
        description: 'Max ms. Default 300000 (5 min). Max 600000 (10 min).',
      },
    },
    required: ['command'],
  },

  handler: async (rawArgs) => {
    const parsed = ArgsSchema.safeParse(rawArgs)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.message }
    }

    if (!existsSync(EV_FIRE_CWD)) {
      return {
        ok: false,
        error: `ev-fire-monitor not found at ${EV_FIRE_CWD}. Set EV_FIRE_PROJECT_DIR.`,
      }
    }

    const { command, forceAnalysis, timeoutMs } = parsed.data
    const cliArgs = [join(EV_FIRE_CWD, 'main.py'), command]
    if (forceAnalysis) cliArgs.push('--force-analysis')

    return new Promise((resolve) => {
      let stdout = ''
      let stderr = ''

      const child = spawn('python', cliArgs, {
        cwd: EV_FIRE_CWD,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
        timeout: timeoutMs ?? 300_000,
      })

      child.stdout.on('data', (d: Buffer) => { stdout += d.toString('utf-8') })
      child.stderr.on('data', (d: Buffer) => { stderr += d.toString('utf-8') })

      child.on('close', (code) => {
        // 解析输出路径
        const mdMatch = stdout.match(/日报已生成：(.+\.md)/)
        const csvMatch = stdout.match(/CSV 已生成：(.+\.csv)/)

        resolve({
          ok: code === 0,
          value: {
            exitCode: code,
            output: stdout.slice(0, 4000),
            errors: stderr.slice(0, 1000),
            ...(mdMatch ? { reportMd: mdMatch[1].trim() } : {}),
            ...(csvMatch ? { reportCsv: csvMatch[1].trim() } : {}),
          },
        })
      })

      child.on('error', (err) => {
        resolve({
          ok: false,
          error: `ev-fire-monitor failed: ${err.message}. Python required. cd ${EV_FIRE_CWD} && pip install -r requirements.txt`,
        })
      })
    })
  },
}
```

---

## 文件改动全矩阵

### 新增文件（8 个）

| # | 文件 | 路线 | 说明 |
|---|------|------|------|
| 1 | `src/components/instance-picker.tsx` | A2 | 启动页组件 |
| 2 | `src/app/api/instance/init/route.ts` | A2 | 初始化 API |
| 3 | `Dockerfile` | A3 | 容器构建 |
| 4 | `docker-compose.yml` | A3 | 编排 |
| 5 | `.dockerignore` | A3 | 排除 |
| 6 | `src/app/api/agent-skills/import/route.ts` | A4 | 导入 API |
| 7 | `src/server/tools/etf-lab.ts` | B1 | ETF 工具 |
| 8 | `src/server/tools/ev-fire-monitor.ts` | B2 | 舆情工具 |

### 修改文件（10 个）

| # | 文件 | 改什么 |
|---|------|--------|
| 1 | `src/app/page.tsx` | 加 InstancePicker 条件 |
| 2 | `src/app/management/page.tsx` | 导出/导入按钮，tertiaryAction |
| 3 | `src/server/tools/registry.ts` | `register(etfLabTool)` + `register(evFireMonitorTool)` + `register(fdsSimTool)` |
| 4 | `src/db/builtin-agents.ts` | `ag_etf_analyst` + `ag_fds_engineer` |
| 5 | `src/db/builtin-agent-skills.ts` | etf-backtest + fds-sim + ev-monitor 共 3 个 Skill |
| 6 | `src/server/tools/fds-sim.ts` | B2 FDS 工具（新建但归入修改类因为后续可能需要迭代） |
| 7 | `src/server/tools/types.ts` | 不加（ToolDef/ToolContext 够用） |
| 8 | `src/shared/types.ts` | 不加（不需要新 StreamEvent） |
| 9 | `src/db/schema.ts` | **不改** |
| 10 | Any existing API route | **不改** |

---

## 测试计划

### 单元测试（Vitest）

| 文件 | 测试 | 验证点 |
|------|------|--------|
| `etf-lab.test.ts` | 6 | parseRunOutput 解析、ArgsSchema 拒绝非法日期、命令构建正确、uv→python 回退逻辑、超时处理、项目不存在错误 |
| `ev-fire-monitor.test.ts` | 4 | 命令构建、输出路径解析、项目不存在错误、LLM 测试输出解析 |
| `agent-skills-import.test.ts` | 5 | 创建成功、跳过冲突、覆盖模式、空数组拒绝、非法 JSON 拒绝 |

### 集成测试（Playwright）

| 场景 | 步骤 |
|------|------|
| A2 首次启动 | 删 DB → 打开首页 → 看到 InstancePicker → 点击 Initialize → 进聊天 |
| A4 导出导入 | 管理面板 → 创建 Skill → 导出 JSON → 导入到新实例 → 列表出现新 Skill |
| B1 ETF 回测 | 群聊 @ETF 分析师 → "帮我跑 equal_weight 2025 年回测" → 看到 Final NAV 等指标 |

---

## Release 里程碑

| 版本 | 内容 | 日期 |
|------|------|------|
| v0.2.0 | A2 启动页 + A4 Skill 导入导出 | Week 1 |
| v0.3.0 | B1 ETF 量化分析师 | Week 2 |
| v0.4.0 | A3 Docker + B2 FDS + 舆情 Agent | Week 3 |
