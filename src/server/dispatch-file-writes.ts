import { createHash, randomUUID } from 'node:crypto'

/**
 * Orchestrator 同波次「代码冲突」检测的写入追踪。
 *
 * 记录每个子 run 经 fs_write 写过的 workspace 文件（绝对路径 → 内容 hash），
 * 供 AgentRunner 在一波并行子任务结束后检测「多个子 agent 写了同一文件」。
 *
 * 从 v2 开始也追踪 bash 工具与 SDK 适配器（Claude Code / Codex）的外部写盘：
 *  - recordBashFileWrite 供 bash.ts 在命令执行后调用
 *  - 适配器通过 recordBashFileWrite 上报 Write/Edit / file_change 事件
 */

const writesByRun = new Map<string, Map<string, string>>()
const bashWritesByRun = new Map<string, Map<string, string>>()

export function recordFileWrite(runId: string, absolutePath: string, content: string): void {
  let files = writesByRun.get(runId)
  if (!files) {
    files = new Map()
    writesByRun.set(runId, files)
  }
  files.set(absolutePath, createHash('sha1').update(content).digest('hex'))
}

/**
 * 记录 bash 工具或 SDK 适配器（Claude Code Write/Edit、Codex file_change）的外部写盘。
 * 由于调用方不一定持有写入内容，这里用随机 UUID 生成伪 hash；
 * 两个 run 写同一文件时 hash 必然不同 → 保守地视为冲突。
 */
export function recordBashFileWrite(runId: string, absolutePath: string): void {
  let files = bashWritesByRun.get(runId)
  if (!files) {
    files = new Map()
    bashWritesByRun.set(runId, files)
  }
  files.set(absolutePath, createHash('sha1').update(randomUUID()).digest('hex'))
}

export function getFileWrites(runId: string): Map<string, string> {
  return writesByRun.get(runId) ?? new Map()
}

export function getBashFileWrites(runId: string): Map<string, string> {
  return bashWritesByRun.get(runId) ?? new Map()
}

export function clearFileWrites(runId: string): void {
  writesByRun.delete(runId)
  bashWritesByRun.delete(runId)
}

export interface RunFileWrites {
  taskId: string
  agentId: string
  runId: string
  /** absolutePath → 内容 hash（来自 fs_write） */
  writes: Map<string, string>
  /** absolutePath → 伪 hash（来自 bash / 适配器外部写盘） */
  bashWrites?: Map<string, string>
}

export interface FileWriteConflict {
  /** 冲突文件的绝对路径 */
  path: string
  contributors: Array<{ taskId: string; agentId: string; runId: string }>
}

/**
 * 检测同一波并行子任务的写冲突：≥2 个子 run 写了同一文件且内容不同（hash 不同）。
 * 内容相同的并发写不算冲突（两个 agent 恰好写出一样的东西）。纯函数，便于单测。
 *
 * 同时合并 fs_write 记录（writes）与 bash/适配器外部写盘（bashWrites）。
 * bashWrites 使用随机伪 hash，因此两个 run 的 bash 写同一文件总是冲突。
 */
export function detectWaveConflicts(runs: RunFileWrites[]): FileWriteConflict[] {
  const byPath = new Map<
    string,
    Array<{ taskId: string; agentId: string; runId: string; hash: string }>
  >()
  for (const run of runs) {
    // 记录当前 run 已经在 byPath 中写过的路径（用于去重：同一 run 的 fs_write + bash 写同一文件只计一次）
    const writtenPaths = new Set<string>()
    // fs_write 记录（含精确内容 hash，优先级更高）
    for (const [absPath, hash] of run.writes) {
      const writers = byPath.get(absPath) ?? []
      writers.push({ taskId: run.taskId, agentId: run.agentId, runId: run.runId, hash })
      byPath.set(absPath, writers)
      writtenPaths.add(absPath)
    }
    // bash/适配器外部写盘（跳过已被 fs_write 覆盖的路径，避免同一 run 自己和自己冲突）
    if (run.bashWrites) {
      for (const [absPath, hash] of run.bashWrites) {
        if (writtenPaths.has(absPath)) continue
        const writers = byPath.get(absPath) ?? []
        writers.push({ taskId: run.taskId, agentId: run.agentId, runId: run.runId, hash })
        byPath.set(absPath, writers)
      }
    }
  }

  const conflicts: FileWriteConflict[] = []
  for (const [absPath, writers] of byPath) {
    if (writers.length < 2) continue
    if (new Set(writers.map((w) => w.hash)).size < 2) continue
    conflicts.push({
      path: absPath,
      contributors: writers.map(({ taskId, agentId, runId }) => ({ taskId, agentId, runId })),
    })
  }
  return conflicts
}
