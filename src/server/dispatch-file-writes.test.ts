import { describe, expect, it } from 'vitest'

import { detectWaveConflicts, type RunFileWrites } from './dispatch-file-writes'

function run(taskId: string, agentId: string, writes: Record<string, string>, bashWrites?: Record<string, string>): RunFileWrites {
  return {
    taskId,
    agentId,
    runId: `run_${taskId}`,
    writes: new Map(Object.entries(writes)),
    ...(bashWrites ? { bashWrites: new Map(Object.entries(bashWrites)) } : {}),
  }
}

function bwr(taskId: string, agentId: string, bashWrites: Record<string, string>): RunFileWrites {
  return {
    taskId,
    agentId,
    runId: `run_${taskId}`,
    writes: new Map(),
    bashWrites: new Map(Object.entries(bashWrites)),
  }
}

describe('detectWaveConflicts', () => {
  it('returns no conflict when runs touch different files', () => {
    expect(
      detectWaveConflicts([
        run('t1', 'ag_pm', { '/ws/a.md': 'h1' }),
        run('t2', 'ag_fe', { '/ws/b.ts': 'h2' }),
      ]),
    ).toEqual([])
  })

  it('flags two runs writing the same file with different content', () => {
    const conflicts = detectWaveConflicts([
      run('t1', 'ag_fe', { '/ws/index.html': 'hashA' }),
      run('t2', 'ag_design', { '/ws/index.html': 'hashB' }),
    ])
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].path).toBe('/ws/index.html')
    expect(conflicts[0].contributors.map((c) => c.taskId).sort()).toEqual(['t1', 't2'])
  })

  it('does not flag identical concurrent writes (same hash)', () => {
    expect(
      detectWaveConflicts([
        run('t1', 'ag_fe', { '/ws/index.html': 'same' }),
        run('t2', 'ag_design', { '/ws/index.html': 'same' }),
      ]),
    ).toEqual([])
  })

  it('detects a conflict among three writers and lists all contributors', () => {
    const conflicts = detectWaveConflicts([
      run('t1', 'a', { '/ws/x': 'h1' }),
      run('t2', 'b', { '/ws/x': 'h2' }),
      run('t3', 'c', { '/ws/x': 'h1' }),
    ])
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].contributors).toHaveLength(3)
  })

  it('ignores a single run even if it writes many files', () => {
    expect(
      detectWaveConflicts([run('t1', 'a', { '/ws/a': 'h1', '/ws/b': 'h2', '/ws/c': 'h3' })]),
    ).toEqual([])
  })

  // ── bash / 适配器外部写盘测试 ──

  it('detects conflict between two bash-only writes to the same file', () => {
    const conflicts = detectWaveConflicts([
      bwr('t1', 'ag_fe', { '/ws/index.html': 'bash-hash-1' }),
      bwr('t2', 'ag_be', { '/ws/index.html': 'bash-hash-2' }),
    ])
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].path).toBe('/ws/index.html')
    expect(conflicts[0].contributors.map((c) => c.taskId).sort()).toEqual(['t1', 't2'])
  })

  it('detects conflict between fs_write and bash write to the same file', () => {
    const conflicts = detectWaveConflicts([
      run('t1', 'ag_fe', { '/ws/index.html': 'hashA' }),
      bwr('t2', 'ag_be', { '/ws/index.html': 'bash-hash' }),
    ])
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].path).toBe('/ws/index.html')
    expect(conflicts[0].contributors.map((c) => c.taskId).sort()).toEqual(['t1', 't2'])
  })

  it('does not flag conflict when bash + fs_write touch different files', () => {
    expect(
      detectWaveConflicts([
        run('t1', 'a', { '/ws/a.ts': 'h1' }),
        bwr('t2', 'b', { '/ws/b.ts': 'bash-hash' }),
      ]),
    ).toEqual([])
  })

  it('merges fs_write and bash writes from the same run without self-conflict', () => {
    // 同一 run 同时有 fs_write 和 bash write 写同一个文件 → 仍是单 run → 无冲突
    expect(
      detectWaveConflicts([
        run('t1', 'a', { '/ws/shared.ts': 'h1' }, { '/ws/shared.ts': 'bash-hash' }),
      ]),
    ).toEqual([])
  })

  it('detects three-run conflict mixing fs_write and bash writes', () => {
    const conflicts = detectWaveConflicts([
      run('t1', 'a', { '/ws/x': 'h1' }),
      bwr('t2', 'b', { '/ws/x': 'bash-1' }),
      bwr('t3', 'c', { '/ws/x': 'bash-2' }),
    ])
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].contributors).toHaveLength(3)
  })

  it('ignores single bash-only run even if it writes many files', () => {
    expect(
      detectWaveConflicts([
        bwr('t1', 'a', { '/ws/a': 'h1', '/ws/b': 'h2', '/ws/c': 'h3' }),
      ]),
    ).toEqual([])
  })
})
