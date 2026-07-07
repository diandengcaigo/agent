import { existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { WorkspaceRow } from '@/db/schema'

import {
  assertNoSymlinkEscape,
  assertPathWithinWorkspace,
  assertPathWithinWorkspaceAllowlist,
  getEffectiveCwd,
  isPathSafe,
  isPathWithin,
  resolveAllowedWorkspacePath,
  resolveSafePath,
  WorkspacePathError,
} from './workspace-utils'

function workspace(overrides: Partial<WorkspaceRow> = {}): WorkspaceRow {
  return {
    id: 'ws_test',
    conversationId: 'conv_test',
    rootPath: path.join(process.cwd(), '.tmp', 'workspace'),
    mode: 'sandbox',
    boundPath: null,
    createdAt: 0,
    ...overrides,
  }
}

describe('getEffectiveCwd', () => {
  it('uses boundPath for local workspaces when present', () => {
    const boundPath = path.join(process.cwd(), 'local-project')
    expect(getEffectiveCwd(workspace({ mode: 'local', boundPath }))).toBe(boundPath)
  })

  it('falls back to rootPath for sandbox or missing local boundPath', () => {
    const rootPath = path.join(process.cwd(), 'sandbox-root')
    expect(getEffectiveCwd(workspace({ rootPath, mode: 'sandbox', boundPath: null }))).toBe(
      rootPath,
    )
    expect(getEffectiveCwd(workspace({ rootPath, mode: 'local', boundPath: null }))).toBe(
      rootPath,
    )
  })
})

describe('isPathWithin', () => {
  it('accepts equal paths and real descendants', () => {
    const root = path.join(process.cwd(), '.tmp', 'workspace')
    expect(isPathWithin(root, root)).toBe(true)
    expect(isPathWithin(path.join(root, 'src', 'file.ts'), root)).toBe(true)
  })

  it('rejects parent escapes and prefix traps', () => {
    const root = path.join(process.cwd(), '.tmp', 'workspace')
    expect(isPathWithin(path.resolve(root, '..', 'outside.txt'), root)).toBe(false)
    expect(isPathWithin(path.join(path.dirname(root), 'workspace-evil'), root)).toBe(false)
  })

  it.runIf(process.platform === 'win32')('is case-insensitive on Windows', () => {
    const root = path.join(process.cwd(), '.tmp', 'workspace')
    expect(isPathWithin(path.join(root.toUpperCase(), 'FILE.TS'), root.toLowerCase())).toBe(true)
  })
})

describe('resolveSafePath', () => {
  it('resolves relative and absolute paths inside the workspace', () => {
    const rootPath = path.join(process.cwd(), '.tmp', 'workspace')
    const ws = workspace({ rootPath })

    expect(resolveSafePath(ws, path.join('src', 'file.ts'))).toBe(
      path.resolve(rootPath, 'src', 'file.ts'),
    )
    expect(resolveSafePath(ws, path.resolve(rootPath, 'README.md'))).toBe(
      path.resolve(rootPath, 'README.md'),
    )
  })

  it('rejects parent escapes and absolute paths outside the workspace', () => {
    const rootPath = path.join(process.cwd(), '.tmp', 'workspace')
    const ws = workspace({ rootPath })

    expect(resolveSafePath(ws, '..')).toBeNull()
    expect(resolveSafePath(ws, path.join(path.dirname(rootPath), 'outside.txt'))).toBeNull()
    expect(resolveSafePath(ws, path.join(path.dirname(rootPath), 'workspace-evil'))).toBeNull()
  })
})

describe('assertPathWithinWorkspace', () => {
  it('returns resolved paths inside the workspace', () => {
    const rootPath = path.join(process.cwd(), '.tmp', 'workspace')
    const ws = workspace({ rootPath })

    expect(assertPathWithinWorkspace(ws, 'notes.md')).toBe(path.resolve(rootPath, 'notes.md'))
  })

  it('throws with context for escapes', () => {
    const ws = workspace()
    expect(() => assertPathWithinWorkspace(ws, '../outside.txt')).toThrow(
      'Path "../outside.txt" is outside workspace',
    )
  })
})

describe('symlink escape detection', () => {
  const tmpDir = path.resolve(tmpdir(), 'hermes-ws-symlink-test')
  const wsDir = path.join(tmpDir, 'workspace')
  const outsideDir = path.join(tmpDir, 'outside')
  const outsideFile = path.join(outsideDir, 'secret.txt')
  const symlinkPath = path.join(wsDir, 'evil-link')
  const symlinkDir = path.join(wsDir, 'evil-dir')

  beforeAll(() => {
    // 清理并重建临时目录结构
    mkdirSync(wsDir, { recursive: true })
    mkdirSync(outsideDir, { recursive: true })
    writeFileSync(outsideFile, 'secret content')
    // 创建指向 workspace 外部的 symlink
    try {
      symlinkSync(outsideFile, symlinkPath)
      symlinkSync(outsideDir, symlinkDir)
    } catch {
      // skip — symlink creation may fail on some Windows configs
    }
  })

  afterAll(() => {
    try {
      rmSync(tmpDir, { recursive: true, force: true })
    } catch {
      // cleanup best-effort
    }
  })

  const runIf = (symlinkExists: boolean) =>
    existsSync(symlinkPath) && existsSync(symlinkDir) ? it : it.skip

  runIf(true)('assertNoSymlinkEscape throws for file symlink pointing outside', () => {
    expect(() => assertNoSymlinkEscape(symlinkPath, wsDir)).toThrow(WorkspacePathError)
    expect(() => assertNoSymlinkEscape(symlinkPath, wsDir)).toThrow(/Symlink escape detected/)
  })

  runIf(true)('assertNoSymlinkEscape throws for directory symlink pointing outside', () => {
    expect(() => assertNoSymlinkEscape(symlinkDir, wsDir)).toThrow(WorkspacePathError)
  })

  runIf(true)('resolveSafePath returns null for symlink escape paths', () => {
    const ws = workspace({ rootPath: wsDir, mode: 'local', boundPath: wsDir })
    expect(resolveSafePath(ws, symlinkPath)).toBeNull()
    expect(resolveSafePath(ws, symlinkDir)).toBeNull()
  })

  runIf(true)('assertPathWithinWorkspace throws for symlink escape paths', () => {
    const ws = workspace({ rootPath: wsDir, mode: 'local', boundPath: wsDir })
    expect(() => assertPathWithinWorkspace(ws, symlinkPath)).toThrow(WorkspacePathError)
    expect(() => assertPathWithinWorkspace(ws, symlinkDir)).toThrow(WorkspacePathError)
  })

  runIf(true)('normal path inside workspace still works', () => {
    const normalFile = path.join(wsDir, 'normal.txt')
    writeFileSync(normalFile, 'ok')
    const ws = workspace({ rootPath: wsDir, mode: 'local', boundPath: wsDir })
    expect(resolveSafePath(ws, 'normal.txt')).toBe(normalFile)
    expect(assertPathWithinWorkspace(ws, 'normal.txt')).toBe(normalFile)
  })
})

describe('resolveAllowedWorkspacePath', () => {
  it('keeps existing workspace boundary behavior when allowlist is empty', () => {
    const rootPath = path.join(process.cwd(), '.tmp', 'workspace')
    const ws = workspace({ rootPath })

    expect(resolveAllowedWorkspacePath(ws, 'src/app.ts', [])).toBe(
      path.resolve(rootPath, 'src', 'app.ts'),
    )
  })

  it('allows paths inside configured workspace allowlist entries', () => {
    const rootPath = path.join(process.cwd(), '.tmp', 'workspace')
    const ws = workspace({ rootPath })

    expect(resolveAllowedWorkspacePath(ws, 'src/app.ts', ['src'])).toBe(
      path.resolve(rootPath, 'src', 'app.ts'),
    )
    expect(resolveAllowedWorkspacePath(ws, path.join(rootPath, 'docs', 'readme.md'), ['docs'])).toBe(
      path.resolve(rootPath, 'docs', 'readme.md'),
    )
  })

  it('rejects paths outside configured workspace allowlist entries', () => {
    const rootPath = path.join(process.cwd(), '.tmp', 'workspace')
    const ws = workspace({ rootPath })

    expect(resolveAllowedWorkspacePath(ws, 'package.json', ['src'])).toBeNull()
    expect(resolveAllowedWorkspacePath(ws, 'src-evil/file.ts', ['src'])).toBeNull()
  })

  it('ignores allowlist entries that escape the workspace', () => {
    const rootPath = path.join(process.cwd(), '.tmp', 'workspace')
    const ws = workspace({ rootPath })

    expect(resolveAllowedWorkspacePath(ws, 'src/app.ts', ['../workspace/src'])).toBeNull()
  })
})

describe('assertPathWithinWorkspaceAllowlist', () => {
  it('throws with allowlist context when target is outside the agent allowlist', () => {
    const ws = workspace()

    expect(() => assertPathWithinWorkspaceAllowlist(ws, 'docs/readme.md', ['src'])).toThrow(
      'Path "docs/readme.md" is outside this agent workspace path allowlist',
    )
  })
})

describe('isPathSafe', () => {
  it('rejects home and sensitive home children', () => {
    const home = homedir()

    expect(isPathSafe(home)).toBe(false)
    expect(isPathSafe(path.join(home, '.ssh'))).toBe(false)
    expect(isPathSafe(path.join(home, '.ssh', 'config'))).toBe(false)
  })

  it('allows ordinary project directories', () => {
    expect(isPathSafe(path.join(homedir(), 'agenthub-project'))).toBe(true)
  })

  it.runIf(process.platform === 'win32')('rejects Windows system and UNC paths', () => {
    const systemDrive = process.env.SystemDrive ?? 'C:'
    expect(isPathSafe(`${systemDrive}\\Windows`)).toBe(false)
    expect(isPathSafe('\\\\?\\C:\\Windows')).toBe(false)
    expect(isPathSafe('\\\\server\\share\\project')).toBe(false)
  })

  it.runIf(process.platform !== 'win32')('rejects POSIX system paths', () => {
    expect(isPathSafe('/etc')).toBe(false)
    expect(isPathSafe('/usr/bin')).toBe(false)
  })
})
