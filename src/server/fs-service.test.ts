import { existsSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { WorkspaceRow } from '@/db/schema'

vi.mock('@/db/client', () => ({
  db: {
    query: {
      workspaces: {
        findFirst: vi.fn(),
      },
    },
  },
  schema: {},
}))

import { listDirInWorkspace, readFileInWorkspace, writeFileInWorkspace } from './fs-service'

const roots: string[] = []

function makeWorkspace(): WorkspaceRow {
  const rootPath = mkdtempSync(path.join(tmpdir(), 'agenthub-fs-service-'))
  roots.push(rootPath)
  return {
    id: 'ws_test',
    conversationId: 'conv_test',
    rootPath,
    mode: 'sandbox',
    boundPath: null,
    createdAt: 0,
  }
}

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop()
    if (root) rmSync(root, { recursive: true, force: true })
  }
})

describe('listDirInWorkspace', () => {
  it('lists visible workspace entries with directories first', () => {
    const workspace = makeWorkspace()
    mkdirSync(path.join(workspace.rootPath, 'src'))
    writeFileSync(path.join(workspace.rootPath, 'README.md'), '# AgentHub')
    writeFileSync(path.join(workspace.rootPath, '.env'), 'SECRET=hidden')

    expect(listDirInWorkspace(workspace, '')).toMatchObject({
      relPath: '',
      absolutePath: workspace.rootPath,
      parent: null,
      entries: [
        { name: 'src', isDirectory: true },
        { name: 'README.md', isDirectory: false, size: 10 },
      ],
    })
  })

  it('rejects directory escapes', () => {
    const workspace = makeWorkspace()

    expect(() => listDirInWorkspace(workspace, '..')).toThrow(
      'Path ".." is outside workspace',
    )
  })

  it('honors an agent workspace path allowlist', () => {
    const workspace = makeWorkspace()
    mkdirSync(path.join(workspace.rootPath, 'src'))
    mkdirSync(path.join(workspace.rootPath, 'docs'))
    writeFileSync(path.join(workspace.rootPath, 'src', 'app.ts'), 'export {}')

    expect(listDirInWorkspace(workspace, 'src', ['src'])).toMatchObject({
      relPath: 'src',
      absolutePath: path.join(workspace.rootPath, 'src'),
    })
    expect(() => listDirInWorkspace(workspace, 'docs', ['src'])).toThrow(
      'Path "docs" is outside this agent workspace path allowlist',
    )
  })
})

describe('readFileInWorkspace', () => {
  it('honors an agent workspace path allowlist', () => {
    const workspace = makeWorkspace()
    mkdirSync(path.join(workspace.rootPath, 'src'))
    writeFileSync(path.join(workspace.rootPath, 'src', 'app.ts'), 'export {}')
    writeFileSync(path.join(workspace.rootPath, 'README.md'), '# AgentHub')

    expect(readFileInWorkspace(workspace, 'src/app.ts', ['src']).content).toBe('export {}')
    expect(() => readFileInWorkspace(workspace, 'README.md', ['src'])).toThrow(
      'Path "README.md" is outside this agent workspace path allowlist',
    )
  })
})

describe('writeFileInWorkspace', () => {
  it('honors an agent workspace path allowlist', () => {
    const workspace = makeWorkspace()
    mkdirSync(path.join(workspace.rootPath, 'src'))

    writeFileInWorkspace(workspace, 'src/app.ts', 'export {}', ['src'])

    expect(existsSync(path.join(workspace.rootPath, 'src', 'app.ts'))).toBe(true)
    expect(() => writeFileInWorkspace(workspace, 'README.md', '# AgentHub', ['src'])).toThrow(
      'Path "README.md" is outside this agent workspace path allowlist',
    )
  })

  it('rejects writes through symlinked or junctioned directories', () => {
    const workspace = makeWorkspace()
    const outsideDir = mkdtempSync(path.join(tmpdir(), 'agenthub-fs-service-outside-'))
    const linkDir = path.join(workspace.rootPath, 'escape')
    const outsideFile = path.join(outsideDir, 'new.txt')

    try {
      symlinkSync(outsideDir, linkDir, process.platform === 'win32' ? 'junction' : 'dir')
    } catch {
      rmSync(outsideDir, { recursive: true, force: true })
      return
    }

    expect(() => writeFileInWorkspace(workspace, 'escape/new.txt', 'leak-test')).toThrow(
      'Path "escape/new.txt" is outside workspace',
    )
    expect(existsSync(outsideFile)).toBe(false)
  })
})
