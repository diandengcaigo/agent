import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'
import { createConversation } from '@/server/conversation-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  completeDurableWorkflow,
  createDurableWorkflow,
  heartbeatDurableWorkflow,
  recoverStaleDurableWorkflows,
  listDurableWorkflows,
} from './durable-workflow-service'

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

describe('durable-workflow-service', () => {
  it('tracks workflow lease, heartbeat, and recovery', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Durable workflow' })
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Workflow',
    })
    await sqliteMem.prepare('UPDATE conversations SET project_id = ? WHERE id = ?').run(project.id, conversation.id)
    await sqliteMem
      .prepare(
        'INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run('run_1', conversation.id, 'ag_orchestrator', null, 'running', null, Date.now() - 10_000)

    const workflow = await createDurableWorkflow(conversation.id, {
      runId: 'run_1',
      workflowName: 'orchestrator',
      leaseOwner: 'worker-a',
      leaseMs: 60_000,
    })
    const heartbeated = await heartbeatDurableWorkflow(workflow.id, { leaseMs: 120_000, signal: 'progress' })
    const completed = await completeDurableWorkflow(workflow.id, 'complete')
    const recovery = await recoverStaleDurableWorkflows(conversation.id, 1_000)

    expect(workflow.status).toBe('queued')
    expect(heartbeated.status).toBe('running')
    expect(completed.status).toBe('complete')
    expect(recovery.recovered).toBe(0)
    await expect(listDurableWorkflows(conversation.id)).resolves.toHaveLength(1)
  })
})
