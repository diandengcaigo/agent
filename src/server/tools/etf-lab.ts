import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'

import { z } from 'zod'

import type { ToolContext, ToolDef, ToolResult } from './types'

const VALID_STRATEGIES = [
  'cash',
  'equal_weight',
  'buy_hold',
  'momentum_top1',
  'multi_factor',
] as const

const VALID_COMMANDS = ['run', 'compare', 'fetch', 'validate', 'report'] as const

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

const ArgsSchema = z.object({
  command: z.enum(VALID_COMMANDS),
  args: z.record(z.string(), z.string()).default({}),
  flags: z.array(z.string()).default([]),
  timeoutMs: z.number().int().positive().default(120_000),
})

const DEFAULT_TIMEOUT_MS = 120_000
const MAX_TIMEOUT_MS = 300_000

// ─── Metrics parsing ──────────────────────────────────────────

interface BacktestMetrics {
  totalReturn?: string
  sharpe?: string
  maxDrawdown?: string
  trades?: string
}

const METRIC_PATTERNS: [keyof BacktestMetrics, RegExp][] = [
  ['totalReturn', /总(?:体)?收[益率]益[率]*[：:]\s*([+-]?\d+(?:\.\d+)?%?)/i],
  ['totalReturn', /Total\s*Return[：:]\s*([+-]?\d+(?:\.\d+)?%?)/i],
  ['sharpe', /夏普比(?:率)?[：:]\s*([+-]?\d+(?:\.\d+)?)/i],
  ['sharpe', /Sharpe(?: Ratio)?[：:]\s*([+-]?\d+(?:\.\d+)?)/i],
  ['maxDrawdown', /最大回撤[：:]\s*([+-]?\d+(?:\.\d+)?%?)/i],
  ['maxDrawdown', /Max(?:imum)?\s*Drawdown[：:]\s*([+-]?\d+(?:\.\d+)?%?)/i],
  ['trades', /交易次?数[：:]\s*(\d+)/i],
  ['trades', /Trades[：:]\s*(\d+)/i],
]

function parseMetrics(output: string): BacktestMetrics | undefined {
  const metrics: BacktestMetrics = {}
  let found = false

  for (const [key, pattern] of METRIC_PATTERNS) {
    if (metrics[key] !== undefined) continue // first match wins
    const m = output.match(pattern)
    if (m) {
      metrics[key] = m[1]
      found = true
    }
  }

  return found ? metrics : undefined
}

// ─── Validation helpers ───────────────────────────────────────

function validateStrategy(args: Record<string, string>): string | null {
  const strategy = args.strategy
  if (strategy === undefined) return null // strategy not required for all commands
  if (!(VALID_STRATEGIES as readonly string[]).includes(strategy)) {
    return `Invalid strategy '${strategy}'. Must be one of: ${VALID_STRATEGIES.join(', ')}`
  }
  return null
}

function validateDates(args: Record<string, string>): string | null {
  for (const key of ['start', 'end', 'startDate', 'endDate', 'date']) {
    const val = args[key]
    if (val !== undefined && !DATE_REGEX.test(val)) {
      return `Invalid date '${val}' for '${key}'. Expected format: YYYY-MM-DD`
    }
  }
  return null
}

// ─── Error / result helpers ───────────────────────────────────

function errorResult(error: string): ToolResult {
  return { ok: false, error }
}

function successResult(exitCode: number | null, output: string, reportPath?: string): ToolResult {
  const metrics = parseMetrics(output)
  return {
    ok: true,
    value: {
      exitCode,
      output: output.slice(0, 10_000),
      ...(metrics && { metrics }),
      ...(reportPath && { reportPath }),
    },
  }
}

// ─── Main tool definition ─────────────────────────────────────

export const etfLabTool: ToolDef = {
  name: 'etf_lab',
  description:
    'ETF quantitative analysis and backtesting. Commands: run (execute backtest with strategy), compare (compare multiple strategies), fetch (download ETF data), validate (validate strategy config), report (generate backtest report). Supports Chinese ETFs with multi-factor rotation strategies.',
  parameters: {
    type: 'object',
    required: ['command'],
    properties: {
      command: {
        type: 'string',
        enum: VALID_COMMANDS,
        description: 'Subcommand: run (backtest), compare (multi-strategy), fetch (data), validate (config), report (generate)',
      },
      args: {
        type: 'object',
        description: 'Key-value args for the subcommand (e.g. { strategy: "momentum_top1", start: "2024-01-01", end: "2024-12-31" })',
        additionalProperties: { type: 'string' },
      },
      flags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Additional CLI flags (e.g. ["--no-cache", "--verbose"])',
      },
      timeoutMs: {
        type: 'number',
        description: 'Timeout in ms (default 120000, max 300000)',
      },
    },
  },
  async handler(args, ctx): Promise<ToolResult> {
    const parsed = ArgsSchema.safeParse(args)
    if (!parsed.success) {
      return errorResult(`Invalid args: ${parsed.error.message}`)
    }

    const { command, args: cmdArgs, flags, timeoutMs } = parsed.data

    // Validate strategy names
    const strategyErr = validateStrategy(cmdArgs)
    if (strategyErr) return errorResult(strategyErr)

    // Validate date formats
    const dateErr = validateDates(cmdArgs)
    if (dateErr) return errorResult(dateErr)

    // Clamp timeout
    const timeout = Math.min(Math.max(timeoutMs ?? DEFAULT_TIMEOUT_MS, 1_000), MAX_TIMEOUT_MS)

    // Resolve project directory
    const projectDir = process.env.ETF_LAB_PROJECT_DIR || 'E:\\etf-quant-lab'

    // Check project directory exists
    if (!existsSync(projectDir)) {
      return errorResult(
        `ETF Lab project directory not found: ${projectDir}. ` +
        `Set ETF_LAB_PROJECT_DIR env var or clone the repository.`,
      )
    }

    // Build CLI arguments
    const cliArgs = ['-m', 'etf_quant_lab.cli', command]

    // Add key=value args
    for (const [key, val] of Object.entries(cmdArgs)) {
      cliArgs.push(`--${key}=${val}`)
    }

    // Add flags
    for (const flag of flags) {
      cliArgs.push(flag)
    }

    return new Promise((resolve) => {
      let settled = false
      let stdout = ''
      let stderr = ''
      let timeoutTimer: ReturnType<typeof setTimeout> | null = null

      const finish = (result: ToolResult) => {
        if (settled) return
        settled = true
        if (timeoutTimer) clearTimeout(timeoutTimer)
        resolve(result)
      }

      const child = spawn('python', cliArgs, {
        cwd: projectDir,
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      })

      child.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8')
      })

      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8')
      })

      child.on('error', (err) => {
        const msg = err instanceof Error ? err.message : String(err)
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
          finish(errorResult(
            'Python not found. Please install Python 3.9+ and ensure it is on PATH.',
          ))
        } else {
          finish(errorResult(`Spawn failed: ${msg}`))
        }
      })

      child.on('close', (exitCode) => {
        const output = [stdout, stderr ? `\n[STDERR]\n${stderr}` : '']
          .filter(Boolean)
          .join('\n')
          .trim()
        finish(successResult(exitCode, output))
      })

      timeoutTimer = setTimeout(() => {
        child.kill('SIGTERM')
        // Give it a moment, then force kill
        setTimeout(() => {
          try { child.kill('SIGKILL') } catch { /* ignore */ }
        }, 2000)

        finish(errorResult(
          `Command timed out after ${timeout / 1000}s. Try reducing the date range or simplifying the strategy.`,
        ))
      }, timeout)
    })
  },
}
