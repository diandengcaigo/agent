import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import path from 'node:path'

import { z } from 'zod'

import type { ToolDef, ToolResult } from './types'

const VALID_COMMANDS = ['list_cases', 'validate', 'run', 'mesh_check', 'analyze_plume', 'run_async', 'check_status', 'get_results'] as const

const ArgsSchema = z.object({
  command: z.enum(VALID_COMMANDS),
  casePath: z.string().min(1).optional(),
  args: z.record(z.string(), z.string()).default({}),
  timeoutMs: z.number().int().positive().default(600_000),
  runId: z.string().optional(),
})

const DEFAULT_CASE_DIR = 'E:\\pyrosim'
const DEFAULT_TIMEOUT_MS = 600_000
const MAX_TIMEOUT_MS = 1_800_000
const MAX_LISTED_CASES = 200
const MAX_OUTPUT_CHARS = 12_000

// ── FDS runs directory ──────────────────────────────────────────────

function getAgentHubDataDir(): string {
  return (
    process.env.AGENTHUB_DATA_DIR ??
    path.resolve(/* turbopackIgnore: true */ process.cwd(), '.agenthub-data')
  )
}

function fdsRunsDir(): string {
  const dir = path.join(getAgentHubDataDir(), 'fds-runs')
  mkdirSync(dir, { recursive: true })
  return dir
}

// ── FDS run status file helpers ─────────────────────────────────────

interface FdsRunStatus {
  runId: string
  status: 'running' | 'completed' | 'failed'
  pid: number | null
  casePath: string
  startedAt: string
  finishedAt: string | null
  exitCode: number | null
  outputPath: string | null
  error: string | null
}

function statusPath(runId: string): string {
  return path.join(fdsRunsDir(), runId, 'status.json')
}

function writeStatus(runId: string, status: FdsRunStatus): void {
  const dir = path.join(fdsRunsDir(), runId)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'status.json'), JSON.stringify(status, null, 2), 'utf8')
}

function readStatus(runId: string): FdsRunStatus | null {
  const sp = statusPath(runId)
  if (!existsSync(sp)) return null
  try {
    return JSON.parse(readFileSync(sp, 'utf8')) as FdsRunStatus
  } catch {
    return null
  }
}

function generateRunId(): string {
  return `fds-${randomUUID().slice(0, 8)}`
}

// ── helpers reused from existing code ───────────────────────────────

function errorResult(error: string): ToolResult {
  return { ok: false, error }
}

function caseDir(): string {
  return path.resolve(process.env.FDS_CASE_DIR || process.env.EV_FIRE_PROJECT_DIR || DEFAULT_CASE_DIR)
}

function candidateBinaries(): string[] {
  const configured = process.env.FDS_BINARY?.trim()
  if (configured) return [configured]
  return [
    'E:\\pyrosim\\app\\pyrosim\\fds\\fds.exe',
    'C:\\Program Files\\FDS\\FDS6\\bin\\fds.exe',
    'C:\\Program Files (x86)\\FDS\\FDS6\\bin\\fds.exe',
    'fds',
  ]
}

function resolveFdsBinary(): string | null {
  for (const binary of candidateBinaries()) {
    if (binary === 'fds') return binary
    if (existsSync(binary)) return binary
  }
  return null
}

function isProbablyBareCommand(binary: string): boolean {
  return !binary.includes('\\') && !binary.includes('/') && !path.isAbsolute(binary)
}

function resolveCasePath(input: string | undefined): { ok: true; absPath: string; relPath: string } | { ok: false; error: string } {
  if (!input) return { ok: false, error: 'casePath is required for this fds_sim command' }

  const root = caseDir()
  const absPath = path.resolve(root, input)
  const relPath = path.relative(root, absPath)
  if (relPath.startsWith('..') || path.isAbsolute(relPath)) {
    return { ok: false, error: 'casePath must stay inside FDS_CASE_DIR' }
  }
  if (!absPath.toLowerCase().endsWith('.fds')) {
    return { ok: false, error: 'casePath must point to a .fds file' }
  }
  if (!existsSync(absPath)) {
    return { ok: false, error: `FDS case file not found: ${relPath}` }
  }
  return { ok: true, absPath, relPath }
}

function listFdsCases(root: string): string[] {
  if (!existsSync(root)) return []

  const found: string[] = []
  const visit = (dir: string, depth: number) => {
    if (depth > 4 || found.length >= MAX_LISTED_CASES) return
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        visit(full, depth + 1)
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.fds')) {
        found.push(path.relative(root, full))
        if (found.length >= MAX_LISTED_CASES) return
      }
    }
  }
  visit(root, 0)
  return found.sort()
}

function summarizeMesh(absPath: string): Record<string, unknown> {
  const text = readFileSync(absPath, 'utf8')
  const lines = text.split(/\r?\n/)
  const meshLines = lines.filter((line) => line.trim().startsWith('&MESH'))
  const obstCount = lines.filter((line) => line.trim().startsWith('&OBST')).length
  const ventCount = lines.filter((line) => line.trim().startsWith('&VENT')).length
  const devcCount = lines.filter((line) => line.trim().startsWith('&DEVC')).length
  const surfCount = lines.filter((line) => line.trim().startsWith('&SURF')).length
  const fireSurfaces = lines
    .filter((line) => line.includes('HRRPUA') || line.includes('RAMP_Q') || line.includes('MASS_FLUX'))
    .slice(0, 20)

  return {
    meshCount: meshLines.length,
    obstCount,
    ventCount,
    devcCount,
    surfCount,
    fireSurfaceClues: fireSurfaces,
  }
}

function summarizeRunOutputs(absPath: string): Record<string, unknown> {
  const dir = path.dirname(absPath)
  const chid = path.basename(absPath, '.fds')
  const candidates = [
    `${chid}.out`,
    `${chid}.err`,
    `${chid}_hrr.csv`,
    `${chid}_devc.csv`,
  ]

  const files = candidates
    .map((name) => {
      const full = path.join(dir, name)
      if (!existsSync(full)) return null
      const stats = statSync(full)
      const content = readFileSync(full, 'utf8')
      const tail = content.slice(-2000)
      return { name, bytes: stats.size, tail }
    })
    .filter((entry): entry is { name: string; bytes: number; tail: string } => entry !== null)

  return { chid, files }
}

function fdsBinaryMissingError(): ToolResult {
  return errorResult(
    'FDS binary not found. Set FDS_BINARY to fds.exe or install FDS/PyroSim so fds is available on PATH.',
  )
}

// ── synchronous run (existing) ──────────────────────────────────────

async function runFds(binary: string, absPath: string, timeoutMs: number, abortSignal: AbortSignal): Promise<ToolResult> {
  if (!isProbablyBareCommand(binary) && !existsSync(binary)) return fdsBinaryMissingError()

  const timeout = Math.min(Math.max(timeoutMs || DEFAULT_TIMEOUT_MS, 1_000), MAX_TIMEOUT_MS)
  return new Promise((resolve) => {
    let settled = false
    let stdout = ''
    let stderr = ''
    let timeoutTimer: ReturnType<typeof setTimeout> | null = null

    const finish = (result: ToolResult) => {
      if (settled) return
      settled = true
      if (timeoutTimer) clearTimeout(timeoutTimer)
      abortSignal.removeEventListener('abort', onAbort)
      resolve(result)
    }

    const child = spawn(binary, [absPath], {
      cwd: path.dirname(absPath),
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })

    const onAbort = () => {
      child.kill('SIGTERM')
      finish(errorResult('FDS run aborted'))
    }
    abortSignal.addEventListener('abort', onAbort, { once: true })

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8')
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })
    child.on('error', (err) => {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        finish(fdsBinaryMissingError())
      } else {
        finish(errorResult(`FDS spawn failed: ${err instanceof Error ? err.message : String(err)}`))
      }
    })
    child.on('close', (exitCode) => {
      finish({
        ok: true,
        value: {
          exitCode,
          output: [stdout, stderr ? `\n[STDERR]\n${stderr}` : ''].join('\n').trim().slice(0, MAX_OUTPUT_CHARS),
        },
      })
    })

    timeoutTimer = setTimeout(() => {
      child.kill('SIGTERM')
      setTimeout(() => {
        try { child.kill('SIGKILL') } catch { /* process already exited */ }
      }, 2000)
      finish(errorResult(`FDS command timed out after ${Math.round(timeout / 1000)}s`))
    }, timeout)
  })
}

// ── async run (new — background / polling) ──────────────────────────

/**
 * Spawn FDS as a detached background process and track its state via the
 * filesystem under .agenthub-data/fds-runs/<runId>/.
 *
 * Returns immediately with a runId used for subsequent check_status /
 * get_results calls.
 */
async function runFdsAsync(
  binary: string,
  absPath: string,
  timeoutMs: number,
): Promise<ToolResult> {
  if (!isProbablyBareCommand(binary) && !existsSync(binary)) return fdsBinaryMissingError()

  const runId = generateRunId()
  const runDir = path.join(fdsRunsDir(), runId)
  mkdirSync(runDir, { recursive: true })

  // Capture output to a file in the run directory
  const stdoutPath = path.join(runDir, 'stdout.txt')
  const stderrPath = path.join(runDir, 'stderr.txt')

  const status: FdsRunStatus = {
    runId,
    status: 'running',
    pid: null,
    casePath: absPath,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    exitCode: null,
    outputPath: null,
    error: null,
  }
  writeStatus(runId, status)

  const timeout = Math.min(Math.max(timeoutMs || DEFAULT_TIMEOUT_MS, 1_000), MAX_TIMEOUT_MS)

  const child = spawn(binary, [absPath], {
    cwd: path.dirname(absPath),
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    // detached + unref so the parent can exit without waiting
    detached: true,
  })

  child.unref()

  status.pid = child.pid ?? null
  writeStatus(runId, status)

  let stdout = ''
  let stderr = ''

  child.stdout?.on('data', (chunk: Buffer) => {
    stdout += chunk.toString('utf8')
  })
  child.stderr?.on('data', (chunk: Buffer) => {
    stderr += chunk.toString('utf8')
  })

  // Timeout guard
  const timeoutTimer = setTimeout(() => {
    try { child.kill('SIGTERM') } catch { /* ignore */ }
    setTimeout(() => {
      try { child.kill('SIGKILL') } catch { /* ignore */ }
    }, 2000)
  }, timeout)

  child.on('error', (err) => {
    clearTimeout(timeoutTimer)
    try { writeFileSync(stdoutPath, stdout, 'utf8') } catch { /* ignore */ }
    try { writeFileSync(stderrPath, stderr, 'utf8') } catch { /* ignore */ }
    const errMsg = (err as NodeJS.ErrnoException).code === 'ENOENT'
      ? 'FDS binary not found'
      : `FDS spawn failed: ${err instanceof Error ? err.message : String(err)}`
    const finalStatus: FdsRunStatus = {
      ...status,
      status: 'failed',
      finishedAt: new Date().toISOString(),
      exitCode: -1,
      outputPath: stdoutPath,
      error: errMsg,
    }
    writeStatus(runId, finalStatus)
  })

  child.on('close', (exitCode) => {
    clearTimeout(timeoutTimer)
    try { writeFileSync(stdoutPath, stdout, 'utf8') } catch { /* ignore */ }
    try { writeFileSync(stderrPath, stderr, 'utf8') } catch { /* ignore */ }
    const finalStatus: FdsRunStatus = {
      ...status,
      status: exitCode === 0 ? 'completed' : 'failed',
      finishedAt: new Date().toISOString(),
      exitCode,
      outputPath: stdoutPath,
      error: exitCode === 0 ? null : `FDS exited with code ${exitCode}`,
    }
    writeStatus(runId, finalStatus)
  })

  return {
    ok: true,
    value: {
      runId,
      status: 'running',
      message: `FDS run started in background. Use fds_sim check_status with runId=${runId} to poll for completion.`,
    },
  }
}

// ── tool definition ─────────────────────────────────────────────────

export const fdsSimTool: ToolDef = {
  name: 'fds_sim',
  description:
    'Run and inspect local FDS/PyroSim fire simulation cases. Commands: list_cases, validate, run (sync), run_async (background), check_status, get_results, mesh_check, analyze_plume. Case paths are resolved under FDS_CASE_DIR.',
  parameters: {
    type: 'object',
    required: ['command'],
    properties: {
      command: {
        type: 'string',
        enum: VALID_COMMANDS,
        description: 'FDS command to run or inspect.',
      },
      casePath: {
        type: 'string',
        description: 'Relative .fds file path under FDS_CASE_DIR. Required except for list_cases and status/result queries.',
      },
      args: {
        type: 'object',
        additionalProperties: { type: 'string' },
        description: 'Reserved for future FDS options; currently ignored for safety.',
      },
      timeoutMs: {
        type: 'number',
        description: 'Timeout in ms for validate/run/run_async. Default 600000, max 1800000.',
      },
      runId: {
        type: 'string',
        description: 'Run ID returned by run_async. Required for check_status and get_results.',
      },
    },
  },
  async handler(args, ctx) {
    const parsed = ArgsSchema.safeParse(args)
    if (!parsed.success) {
      return errorResult(`Invalid args: ${parsed.error.message}`)
    }

    const root = caseDir()

    // ── list_cases (no casePath needed) ──────────────────────────
    if (parsed.data.command === 'list_cases') {
      return { ok: true, value: { caseDir: root, cases: listFdsCases(root) } }
    }

    // ── check_status (no casePath needed, needs runId) ──────────
    if (parsed.data.command === 'check_status') {
      if (!parsed.data.runId) {
        return errorResult('runId is required for check_status')
      }
      const status = readStatus(parsed.data.runId)
      if (!status) {
        return errorResult(`FDS run not found: ${parsed.data.runId}`)
      }
      // If the process is still running, check if pid is still alive
      if (status.status === 'running' && status.pid) {
        try {
          // Sending signal 0 checks existence without killing
          process.kill(status.pid, 0)
        } catch {
          // Process is no longer alive but status wasn't updated — mark as unknown
          status.status = 'failed'
          status.error = (status.error ?? '') + ' (process no longer alive)'
        }
      }
      return { ok: true, value: status }
    }

    // ── get_results (no casePath needed, needs runId) ───────────
    if (parsed.data.command === 'get_results') {
      if (!parsed.data.runId) {
        return errorResult('runId is required for get_results')
      }
      const status = readStatus(parsed.data.runId)
      if (!status) {
        return errorResult(`FDS run not found: ${parsed.data.runId}`)
      }
      if (status.status === 'running') {
        return errorResult(`FDS run ${parsed.data.runId} is still running. Use check_status to poll.`)
      }
      if (!status.outputPath || !existsSync(status.outputPath)) {
        return errorResult(`No output file found for run ${parsed.data.runId}`)
      }
      const output = readFileSync(status.outputPath, 'utf8').slice(0, MAX_OUTPUT_CHARS)
      return {
        ok: true,
        value: {
          runId: status.runId,
          status: status.status,
          exitCode: status.exitCode,
          error: status.error,
          output,
        },
      }
    }

    // ── commands requiring casePath ─────────────────────────────
    const caseResult = resolveCasePath(parsed.data.casePath)
    if (!caseResult.ok) return errorResult(caseResult.error)

    if (parsed.data.command === 'mesh_check') {
      return {
        ok: true,
        value: {
          casePath: caseResult.relPath,
          ...summarizeMesh(caseResult.absPath),
        },
      }
    }

    if (parsed.data.command === 'analyze_plume') {
      return {
        ok: true,
        value: {
          casePath: caseResult.relPath,
          ...summarizeRunOutputs(caseResult.absPath),
        },
      }
    }

    const binary = resolveFdsBinary()
    if (!binary) return fdsBinaryMissingError()

    // ── run_async (new) ─────────────────────────────────────────
    if (parsed.data.command === 'run_async') {
      return runFdsAsync(binary, caseResult.absPath, parsed.data.timeoutMs)
    }

    // ── run / validate (existing sync) ──────────────────────────
    return runFds(binary, caseResult.absPath, parsed.data.timeoutMs, ctx.abortSignal)
  },
}
