import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createConversation } from '@/server/conversation-service'
import { createDurableWorkflow } from '@/server/durable-workflow-service'
import { recordSideEffectIntent } from '@/server/side-effect-ledger-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { GET, POST } from './route'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('workflow-migrations route', () => {
  it('prepares and applies a workflow migration', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Migration route',
    })
    seedRuns(conversation.id)

    await createDurableWorkflow(conversation.id, {
      runId: 'run_source',
      workflowName: 'orchestrator-v1',
      leaseOwner: 'worker-a',
      leaseMs: 60_000,
    })
    await recordSideEffectIntent({
      conversationId: conversation.id,
      runId: 'run_source',
      agentId: 'ag_orchestrator',
      kind: 'file_write',
      subject: 'docs/spec.md',
      idempotencyKey: 'run_source:docs/spec.md:hash',
      compensationKind: 'restore_file',
      request: {
        path: 'docs/spec.md',
        oldContent: 'old spec',
        newContent: 'new spec',
      },
    })

    const response = await POST(
      new NextRequest('http://localhost', {
        method: 'POST',
        body: JSON.stringify({
          sourceRunId: 'run_source',
          targetWorkflowName: 'orchestrator-v2',
          targetRunId: 'run_target',
          reason: 'migrate to v2',
        }),
      }),
      { params: Promise.resolve({ id: conversation.id }) },
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      migration: { status: string; stateTransferBundle: { recoverableSideEffects: string[] } }
      targetWorkflow: { workflowName: string }
    }
    expect(body.migration.status).toBe('applied')
    expect(body.migration.stateTransferBundle.recoverableSideEffects).toHaveLength(1)
    expect(body.targetWorkflow.workflowName).toBe('orchestrator-v2')

    const listResponse = await GET(new NextRequest('http://localhost'), {
      params: Promise.resolve({ id: conversation.id }),
    })
    expect(listResponse.status).toBe(200)
    const listBody = (await listResponse.json()) as { migrations: Array<{ status: string }> }
    expect(listBody.migrations).toHaveLength(1)
    expect(listBody.migrations[0]?.status).toBe('applied')
  })
})

function seedRuns(conversationId: string): void {
  sqliteMem
    .prepare(
      'INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run('run_source', conversationId, 'ag_orchestrator', null, 'running', null, Date.now() - 5000)
  sqliteMem
    .prepare(
      'INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run('run_target', conversationId, 'ag_orchestrator', null, 'queued', null, Date.now())
}
