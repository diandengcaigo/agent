import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

import {
  applyWorkflowMigration,
  listWorkflowMigrations,
  prepareWorkflowMigration,
} from './workflow-migration-service'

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

describe('workflow-migration-service', () => {
  it('prepares and applies a hot swap bundle with recoverable side effects', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Workflow migration',
    })
    sqliteMem
      .prepare('UPDATE conversations SET project_id = ? WHERE id = ?')
      .run('prj_test', conversation.id)
    sqliteMem
      .prepare(
        'INSERT INTO projects (id, name, goal, status, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run('prj_test', 'Project', 'Goal', 'DRAFT', 'local-user', 1, 0, 0, 1, Date.now(), Date.now())
    sqliteMem
      .prepare(
        'INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run('run_source', conversation.id, 'ag_orchestrator', null, 'running', null, Date.now() - 5000)
    sqliteMem
      .prepare(
        'INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run('run_target', conversation.id, 'ag_orchestrator', null, 'queued', null, Date.now())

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

    const prepared = await prepareWorkflowMigration({
      conversationId: conversation.id,
      sourceRunId: 'run_source',
      targetWorkflowName: 'orchestrator-v2',
      targetAgentId: 'ag_orchestrator',
      strategy: 'hot_swap',
      reason: 'upgrade to v2',
    })

    expect(prepared.status).toBe('prepared')
    expect(prepared.stateTransferBundle).toMatchObject({
      kind: 'workflow_migration_bundle',
      targetWorkflowName: 'orchestrator-v2',
    })

    const applied = await applyWorkflowMigration(prepared.id, { targetRunId: 'run_target' })
    expect(applied.migration.status).toBe('applied')
    expect(applied.targetWorkflow?.workflowName).toBe('orchestrator-v2')

    const sourceWorkflow = await sqliteMem
      .prepare('SELECT status, last_signal, error FROM durable_workflow_instances WHERE run_id = ?')
      .get('run_source') as { status: string; last_signal: string; error: string }
    expect(sourceWorkflow).toMatchObject({
      status: 'recovered',
      last_signal: 'migrated:run_target',
      error: 'Migrated to run run_target',
    })

    const migrations = await listWorkflowMigrations(conversation.id)
    expect(migrations).toHaveLength(1)
    expect(migrations[0]?.status).toBe('applied')
  })
})
