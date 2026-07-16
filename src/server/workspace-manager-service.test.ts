import { existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as actualSchema from '@/db/schema'

const state = vi.hoisted(() => ({
  rows: [] as Array<{
    id: string
    conversationId: string
    rootPath: string
    mode: 'sandbox' | 'local'
    boundPath: string | null
    createdAt: number
  }>,
}))

vi.mock('drizzle-orm', async () => {
  const actual = await vi.importActual<typeof import('drizzle-orm')>('drizzle-orm')
  return {
    ...actual,
    eq: vi.fn((left: unknown, right: unknown) => ({ left, right })),
  }
})

vi.mock('@/db/client', () => ({
  db: {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn((condition: { left?: unknown; right?: unknown }) => ({
          get: () => {
            if (condition.left !== actualSchema.workspaces.conversationId) return undefined
            return state.rows.find((row) => row.conversationId === condition.right)
          },
        })),
      })),
    })),
    insert: vi.fn(() => ({
      values: async (row: (typeof state.rows)[number]) => {
        state.rows.push(row)
      },
    })),
  },
  schema: actualSchema,
}))

vi.mock('@/server/ids', () => ({
  newWorkspaceId: vi.fn(() => 'ws_test_id'),
}))

import { createWorkspace } from './workspace-manager-service'
const sandboxRoot = path.join(process.cwd(), '.agenthub-data', 'workspaces', 'ws_test_id')

beforeEach(() => {
  state.rows.length = 0
  vi.clearAllMocks()
})

afterEach(() => {
  rmSync(sandboxRoot, { recursive: true, force: true })
})

describe('createWorkspace', () => {
  it('returns conflict for duplicate conversation workspaces', async () => {
    state.rows.push({
      id: 'ws_existing',
      conversationId: 'conv_1',
      rootPath: path.join(tmpdir(), 'agenthub-existing'),
      mode: 'sandbox',
      boundPath: null,
      createdAt: 1,
    })

    await expect(createWorkspace('conv_1')).rejects.toMatchObject({
      code: 'WORKSPACE_ALREADY_EXISTS',
    })
  })

  it('canonicalizes local bound paths before storing them', async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'agenthub-workspace-bound-'))
    const realDir = path.join(tmp, 'real')
    const linkDir = path.join(tmp, 'link')
    mkdirSync(realDir, { recursive: true })

    try {
      symlinkSync(realDir, linkDir, process.platform === 'win32' ? 'junction' : 'dir')
    } catch {
      rmSync(tmp, { recursive: true, force: true })
      return
    }

    const workspace = await createWorkspace('conv_2', {
      mode: 'local',
      boundPath: linkDir,
    })

    expect(workspace.mode).toBe('local')
    expect(workspace.boundPath).toBe(path.resolve(realDir))
    expect(workspace.rootPath).toBe(path.resolve(realDir))
    expect(state.rows).toHaveLength(1)
    expect(state.rows[0]?.boundPath).toBe(path.resolve(realDir))
    expect(existsSync(workspace.rootPath)).toBe(true)
  })
})
