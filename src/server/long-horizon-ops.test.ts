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

import { getLongHorizonOpsSummary } from './long-horizon-ops'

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

describe('long-horizon-ops', () => {
  it('reports ready-to-stop when no active work remains', async () => {
    const summary = await getLongHorizonOpsSummary()
    expect(summary.readyToStop).toBe(true)
    expect(summary.stopState).toBe('READY_TO_STOP')
  })

  it('reports cleanup blockers for active runs, workflows, handoffs, and side effects', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Long horizon',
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
    sqliteMem
      .prepare(
        `INSERT INTO pending_handoffs (
          id, conversation_id, parent_run_id, source_task_id, from_agent_id, suggested_to_agent_id,
          resolved_to_agent_id, original_request, editable_draft, agent_suggested_risk, system_risk_level,
          system_risk_reasons, lineage, handoff_depth, request_key, dispatch_key, requested_event_id,
          pending_approval_event_id, status, version, resolved_by, dispatched_task_id, dispatch_attempted_at,
          created_at, resolved_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'phf_1',
        conversation.id,
        'run_source',
        'task_1',
        'ag_orchestrator',
        null,
        null,
        JSON.stringify({ objective: 'handoff' }),
        JSON.stringify({ resolvedToAgentId: null, pending: [], acceptanceCriteria: [], instructions: '' }),
        null,
        'medium',
        JSON.stringify([]),
        JSON.stringify([]),
        1,
        'req_1',
        null,
        'tev_1',
        null,
        'pending',
        1,
        null,
        null,
        null,
        Date.now(),
        null,
      )

    const summary = await getLongHorizonOpsSummary()
    expect(summary.readyToStop).toBe(false)
    expect(summary.stopState).toBe('NEEDS_CLEANUP')
    expect(summary.activeRuns).toBeGreaterThan(0)
    expect(summary.activeWorkflows).toBeGreaterThan(0)
    expect(summary.pendingHandoffs).toBeGreaterThan(0)
    expect(summary.recoverableSideEffects).toBeGreaterThan(0)
    expect(summary.cleanupTargets).toEqual(expect.arrayContaining([
      'drain active runs',
      'recover or complete durable workflows',
      'resolve pending handoffs',
      'compensate recoverable side effects',
    ]))
  })
})

function seedRuns(conversationId: string): void {
  sqliteMem
    .prepare(
      'INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run('run_source', conversationId, 'ag_orchestrator', null, 'running', null, Date.now() - 5000)
}
