import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { NextRequest } from 'next/server'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
let workspaceRoot: string
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { createConversation } from '@/server/conversation-service'
import { recordSideEffectIntent } from '@/server/side-effect-ledger-service'
import { GET, POST } from './route'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  workspaceRoot = mkdtempSync(path.join(os.tmpdir(), 'agenthub-side-effect-route-'))
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
  rmSync(workspaceRoot, { recursive: true, force: true })
})

describe('side-effect route', () => {
  it('lists side effects and compensates file writes', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Route',
    })
    seedWorkspaceAndRun(conversation.id, workspaceRoot, 'run_route')

    const target = path.join(workspaceRoot, 'docs', 'note.txt')
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, 'new content', 'utf8')

    const sideEffect = await recordSideEffectIntent({
      conversationId: conversation.id,
      runId: 'run_route',
      agentId: 'ag_orchestrator',
      kind: 'file_write',
      subject: 'docs/note.txt',
      idempotencyKey: 'run_route:docs/note.txt:sha1',
      compensationKind: 'restore_file',
      request: {
        path: 'docs/note.txt',
        oldContent: 'old content',
        newContent: 'new content',
      },
    })

    const listResponse = await GET(new NextRequest('http://localhost'), {
      params: Promise.resolve({ id: conversation.id }),
    })
    expect(listResponse.status).toBe(200)
    const listBody = (await listResponse.json()) as {
      summary: { total: number; recoverable: number }
      sideEffects: Array<{ id: string }>
      recoverable: Array<{ id: string }>
      snapshot: { summary: { total: number; recoverable: number } }
    }
    expect(listBody.summary).toMatchObject({ total: 1, recoverable: 1 })
    expect(listBody.sideEffects).toHaveLength(1)
    expect(listBody.recoverable).toHaveLength(1)
    expect(listBody.snapshot.summary).toMatchObject({ total: 1, recoverable: 1 })

    const postResponse = await POST(
      new NextRequest('http://localhost', {
        method: 'POST',
        body: JSON.stringify({ effectId: sideEffect.id, reason: 'rollback' }),
      }),
      {
        params: Promise.resolve({ id: conversation.id }),
      },
    )
    expect(postResponse.status).toBe(200)
    const postBody = (await postResponse.json()) as { sideEffect: { state: string } }
    expect(postBody.sideEffect.state).toBe('compensated')
    expect(readFileSync(target, 'utf8')).toBe('old content')
  })
})

function seedWorkspaceAndRun(conversationId: string, rootPath: string, runId: string): void {
  const workspaceUpdate = sqliteMem
    .prepare('UPDATE workspaces SET root_path = ?, created_at = ? WHERE conversation_id = ?')
    .run(rootPath, Date.now(), conversationId)
  if (workspaceUpdate.changes === 0) {
    sqliteMem
      .prepare(
        "INSERT INTO workspaces (id, conversation_id, root_path, mode, bound_path, created_at) VALUES (?, ?, ?, 'sandbox', NULL, ?)",
      )
      .run(`ws_${runId}`, conversationId, rootPath, Date.now())
  }
  sqliteMem
    .prepare(
      'INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run(runId, conversationId, 'ag_orchestrator', null, 'running', null, Date.now())
}
