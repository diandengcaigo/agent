import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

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
import { createProject } from '@/server/project-service'
import { recordSideEffectIntent } from '@/server/side-effect-ledger-service'
import { getProjectSideEffectLedgerSummary, recoverProjectSideEffect } from './project-side-effect-ledger'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  workspaceRoot = mkdtempSync(path.join(os.tmpdir(), 'agenthub-project-side-effects-'))
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
  rmSync(workspaceRoot, { recursive: true, force: true })
})

describe('project-side-effect-ledger', () => {
  it('summarizes recoverable side effects for the project conversation', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Project side effects',
    })
    const project = await createProject({
      name: 'Project Side Effects',
      goal: 'Inspect side effects',
      primaryConversationId: conversation.id,
    })
    seedWorkspaceAndRun(conversation.id, workspaceRoot, 'run_1')

    const target = path.join(workspaceRoot, 'docs', 'note.txt')
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, 'new content', 'utf8')

    await recordSideEffectIntent({
      conversationId: conversation.id,
      runId: 'run_1',
      agentId: 'ag_orchestrator',
      kind: 'file_write',
      subject: 'docs/note.txt',
      idempotencyKey: 'run_1:docs/note.txt:sha1',
      compensationKind: 'restore_file',
      request: {
        path: 'docs/note.txt',
        oldContent: 'old content',
        newContent: 'new content',
      },
    })

    const summary = await getProjectSideEffectLedgerSummary(project.id)

    expect(summary.projectId).toBe(project.id)
    expect(summary.conversationId).toBe(conversation.id)
    expect(summary.sideEffects).toHaveLength(1)
    expect(summary.recoverableSideEffects).toHaveLength(1)
    expect(summary.affectedFiles).toEqual(['docs/note.txt'])
    expect(summary.sideEffects[0]?.recoverable).toBe(true)
  })

  it('compensates a project side effect and refreshes the summary', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Project side effects',
    })
    const project = await createProject({
      name: 'Project Side Effects',
      goal: 'Inspect side effects',
      primaryConversationId: conversation.id,
    })
    seedWorkspaceAndRun(conversation.id, workspaceRoot, 'run_2')

    const target = path.join(workspaceRoot, 'docs', 'note.txt')
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, 'new content', 'utf8')

    const sideEffect = await recordSideEffectIntent({
      conversationId: conversation.id,
      runId: 'run_2',
      agentId: 'ag_orchestrator',
      kind: 'file_write',
      subject: 'docs/note.txt',
      idempotencyKey: 'run_2:docs/note.txt:sha1',
      compensationKind: 'restore_file',
      request: {
        path: 'docs/note.txt',
        oldContent: 'old content',
        newContent: 'new content',
      },
    })

    const recovered = await recoverProjectSideEffect(project.id, sideEffect.id, 'manual rollback')

    expect(recovered.sideEffect.state).toBe('compensated')
    expect(recovered.summary.recoverableSideEffects).toHaveLength(0)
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
