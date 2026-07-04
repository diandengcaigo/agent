import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  listDurableWorkflows: vi.fn(),
  getDurableWorkflowSnapshot: vi.fn(),
  recoverStaleDurableWorkflows: vi.fn(),
  completeDurableWorkflowByRunId: vi.fn(),
}))

vi.mock('@/server/durable-workflow-service', () => service)

import { GET, PATCH, POST } from './route'

describe('/api/conversations/[id]/workflow-state', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists workflows', async () => {
    service.listDurableWorkflows.mockResolvedValue([{ id: 'dwf_1', runId: 'run_1' }])
    service.getDurableWorkflowSnapshot.mockResolvedValue({
      conversationId: 'conv_1',
      generatedAt: 123,
      staleAfterMs: 300000,
      total: 1,
      statusCounts: {
        queued: 1,
        running: 0,
        waiting: 0,
        complete: 0,
        failed: 0,
        aborted: 0,
        recovered: 0,
      },
      staleWorkflowIds: [],
      leaseExpiringSoonWorkflowIds: [],
      recoverableWorkflowIds: [],
      nextStep: 'Durable workflow state is stable. Keep heartbeats fresh and complete finished runs.',
      workflows: [{ id: 'dwf_1', runId: 'run_1' }],
    })

    const response = await GET(new Request('http://localhost/api/conversations/conv_1/workflow-state'), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      workflows: [{ id: 'dwf_1', runId: 'run_1' }],
      snapshot: {
        conversationId: 'conv_1',
        generatedAt: 123,
        staleAfterMs: 300000,
        total: 1,
        statusCounts: {
          queued: 1,
          running: 0,
          waiting: 0,
          complete: 0,
          failed: 0,
          aborted: 0,
          recovered: 0,
        },
        staleWorkflowIds: [],
        leaseExpiringSoonWorkflowIds: [],
        recoverableWorkflowIds: [],
        nextStep: 'Durable workflow state is stable. Keep heartbeats fresh and complete finished runs.',
        workflows: [{ id: 'dwf_1', runId: 'run_1' }],
      },
    })
  })

  it('recovers stale workflows', async () => {
    service.recoverStaleDurableWorkflows.mockResolvedValue({ total: 1, stale: 1, recovered: 1, failed: 0 })

    const response = await POST(
      new Request('http://localhost/api/conversations/conv_1/workflow-state', {
        method: 'POST',
        body: JSON.stringify({ staleAfterMs: 1000 }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: 'conv_1' }) },
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ summary: { total: 1, stale: 1, recovered: 1, failed: 0 } })
  })

  it('completes a workflow by run id', async () => {
    service.completeDurableWorkflowByRunId.mockResolvedValue({ id: 'dwf_1', runId: 'run_1' })

    const response = await PATCH(
      new Request('http://localhost/api/conversations/conv_1/workflow-state', {
        method: 'PATCH',
        body: JSON.stringify({ runId: 'run_1' }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: 'conv_1' }) },
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      workflow: { id: 'dwf_1', runId: 'run_1' },
      conversationId: 'conv_1',
    })
  })
})
