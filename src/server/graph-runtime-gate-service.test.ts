import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProjectApproval } from '@/server/paac-approval-service'
import { createProjectTask } from '@/server/paac-task-service'
import { createProject } from '@/server/project-service'
import { createProjectCheckpoint } from '@/server/project-recovery-service'
import { GraphRuntimeGateSnapshotSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { getGraphRuntimeGateSnapshot, requestGraphDraftReview, saveGraphDraft } from './graph-runtime-gate-service'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  vi.resetAllMocks()
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('graph-runtime-gate-service', () => {
  it('projects project task DAG, human gates, and checkpoints without creating runtime state', async () => {
    const project = await createProject({ name: 'Graph gate', goal: 'Project graph draft' })
    const planTask = await createProjectTask({ projectId: project.id, title: 'Plan work', kind: 'planning' })
    const implementTask = await createProjectTask({
      projectId: project.id,
      title: 'Implement work',
      kind: 'implementation',
      dependsOnTaskIds: [planTask.id],
    })
    const approval = await createProjectApproval({
      projectId: project.id,
      taskId: implementTask.id,
      riskLevel: 'medium',
      request: {
        kind: 'graph_runtime_gate',
        action: 'review_graph_draft',
      },
    })
    const checkpoint = await createProjectCheckpoint({
      projectId: project.id,
      label: 'Graph draft checkpoint',
      summary: 'Graph state can be reviewed.',
      createdBy: 'operator',
    })

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())

    expect(snapshot.summary).toMatchObject({
      graphs: 1,
      waitingHuman: 1,
      checkpoints: 1,
      savedDrafts: 0,
      draftReviews: 0,
    })

    const graph = snapshot.graphs[0]
    expect(graph).toMatchObject({
      projectId: project.id,
      status: 'waiting_human',
      rootTaskId: planTask.id,
      checkpointId: checkpoint.id,
    })
    expect(graph.executorNodes).toHaveLength(2)
    expect(graph.humanGateNodes).toEqual([`graph:${project.id}:approval:${approval.id}`])
    expect(graph.nodes.map((node) => node.nodeType)).toEqual([
      'planner',
      'tool_router',
      'executor',
      'executor',
      'human_gate',
      'checkpoint',
    ])
    expect(graph.edges.map((edge) => edge.edgeType)).toContain('dependency')
    expect(graph.edges.map((edge) => edge.edgeType)).toContain('task_to_human_gate')
  })

  it('returns an empty snapshot when no projects exist', async () => {
    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())

    expect(snapshot.summary).toEqual({
      graphs: 0,
      nodes: 0,
      waitingHuman: 0,
      blocked: 0,
      checkpoints: 0,
      savedDrafts: 0,
      draftReviews: 0,
    })
    expect(snapshot.graphs).toEqual([])
  })

  it('saves a graph draft as an append-only project event', async () => {
    const project = await createProject({ name: 'Persistent graph gate', goal: 'Save graph draft as event evidence' })
    await createProjectTask({ projectId: project.id, title: 'Draft graph task', kind: 'planning' })

    const draft = await saveGraphDraft({
      projectId: project.id,
      savedBy: 'operator',
      reason: 'Freeze graph draft before runtime work.',
    })

    expect(draft).toMatchObject({
      projectId: project.id,
      graphId: `graph_${project.id}`,
      graphVersion: 1,
      savedBy: 'operator',
      reason: 'Freeze graph draft before runtime work.',
    })
    expect(draft.sourceEventId).toMatch(/^pevt_/)
    expect(draft.graph.savedDraftCount).toBe(0)

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary.savedDrafts).toBe(1)
    expect(snapshot.graphs[0]).toMatchObject({
      projectId: project.id,
      savedDraftCount: 1,
      latestSavedDraftEventId: draft.sourceEventId,
      latestSavedAt: draft.savedAt,
    })
  })

  it('requests a human review approval for the latest saved graph draft', async () => {
    const project = await createProject({ name: 'Review graph gate', goal: 'Review saved graph draft' })
    await createProjectTask({ projectId: project.id, title: 'Draft review task', kind: 'planning' })
    const draft = await saveGraphDraft({
      projectId: project.id,
      savedBy: 'operator',
      reason: 'Freeze graph draft before review.',
    })

    const result = await requestGraphDraftReview({
      projectId: project.id,
      requestedBy: 'operator',
      reason: 'Review saved graph draft.',
    })

    expect(result.created).toBe(true)
    expect(result.review).toMatchObject({
      projectId: project.id,
      graphDraftEventId: draft.sourceEventId,
      graphId: draft.graphId,
      graphVersion: 1,
      approvalStatus: 'REQUESTED',
      requestedBy: 'operator',
      reason: 'Review saved graph draft.',
    })

    const snapshot = GraphRuntimeGateSnapshotSchema.parse(await getGraphRuntimeGateSnapshot())
    expect(snapshot.summary.draftReviews).toBe(1)
    expect(snapshot.graphs[0]).toMatchObject({
      projectId: project.id,
      draftReviewCount: 1,
      latestDraftReviewApprovalId: result.review.approvalId,
      latestDraftReviewStatus: 'REQUESTED',
    })
  })

  it('returns an existing graph draft review approval for the same saved draft', async () => {
    const project = await createProject({ name: 'Idempotent review gate', goal: 'Avoid duplicate draft reviews' })
    await createProjectTask({ projectId: project.id, title: 'Draft task', kind: 'planning' })
    await saveGraphDraft({ projectId: project.id, savedBy: 'operator' })

    const first = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })
    const second = await requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.review.approvalId).toBe(first.review.approvalId)
  })

  it('rejects draft review requests when no saved draft exists', async () => {
    const project = await createProject({ name: 'Missing draft review gate', goal: 'Reject missing saved draft review' })
    await createProjectTask({ projectId: project.id, title: 'Unsaved graph task', kind: 'planning' })

    await expect(requestGraphDraftReview({ projectId: project.id, requestedBy: 'operator' }))
      .rejects.toMatchObject({ code: 'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND' })
  })
})
