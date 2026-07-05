import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject, transitionProject } from '@/server/project-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { GET, PATCH, POST } from './route'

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

describe('goal-ledger route', () => {
  it('creates, drifts, and rewrites a goal through the project API', async () => {
    const project = await createProject({ name: 'Goal route', goal: 'Ship v1' })

    const createResponse = await POST(
      new NextRequest('http://localhost', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Ship v1',
          description: 'Deliver the first production slice',
          expectedProjectStatus: 'DRAFT',
          expectedSignals: ['project.created'],
          evidence: ['project.created'],
        }),
      }),
      { params: Promise.resolve({ id: project.id }) },
    )
    expect(createResponse.status).toBe(200)

    const cleanResponse = await GET(new NextRequest('http://localhost'), {
      params: Promise.resolve({ id: project.id }),
    })
    const cleanBody = (await cleanResponse.json()) as { summary: { driftState: string }; snapshot: { summary: { driftState: string } } }
    expect(cleanBody.summary.driftState).toBe('clean')
    expect(cleanBody.snapshot.summary.driftState).toBe('clean')

    await transitionProject(project.id, {
      expectedVersion: 1,
      status: 'PLANNING',
      reason: 'planning started',
    })

    const driftResponse = await GET(new NextRequest('http://localhost'), {
      params: Promise.resolve({ id: project.id }),
    })
    const driftBody = (await driftResponse.json()) as {
      summary: { driftState: string; blockers: string[] }
      nodes: Array<{ goal: { id: string } }>
      snapshot: { summary: { driftState: string; blockers: string[] } }
    }
    expect(driftBody.summary.driftState).toBe('drifted')
    expect(driftBody.snapshot.summary.driftState).toBe('drifted')
    expect(driftBody.summary.blockers[0]).toContain('PLANNING')

    const rootGoalId = driftBody.nodes.find((node) => node.goal.id)?.goal.id
    expect(rootGoalId).toBeTruthy()

    const rewriteResponse = await PATCH(
      new NextRequest('http://localhost', {
        method: 'PATCH',
        body: JSON.stringify({
          goalId: rootGoalId,
          title: 'Ship v1 planning phase',
          description: 'Align the goal to the planning phase',
          expectedProjectStatus: 'PLANNING',
          expectedSignals: ['planning checklist ready'],
          evidence: ['transitionProject PLANNING'],
          reason: 'scope moved from draft to planning',
        }),
      }),
      { params: Promise.resolve({ id: project.id }) },
    )
    expect(rewriteResponse.status).toBe(200)

    const finalResponse = await GET(new NextRequest('http://localhost'), {
      params: Promise.resolve({ id: project.id }),
    })
    const finalBody = (await finalResponse.json()) as {
      summary: { driftState: string }
      nodes: Array<{ goal: { status: string } }>
      snapshot: { summary: { driftState: string } }
    }
    expect(finalBody.summary.driftState).toBe('clean')
    expect(finalBody.snapshot.summary.driftState).toBe('clean')
    expect(finalBody.nodes.some((node) => node.goal.status === 'superseded')).toBe(true)
    expect(finalBody.nodes.some((node) => node.goal.status === 'active')).toBe(true)
  })
})
