import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createWorkIntakeItem: vi.fn(),
  getWorkIntakeReadiness: vi.fn(),
  listWorkIntakeItems: vi.fn(),
  updateWorkIntakeItem: vi.fn(),
}))

vi.mock('@/server/work-intake-service', () => service)

import { GET, PATCH, POST } from './route'

function jsonRequest(body: unknown, method: 'POST' | 'PATCH') {
  return new Request('http://localhost/api/projects/prj_1/work-intake', {
    method,
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/work-intake', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns work intake items and readiness', async () => {
    service.listWorkIntakeItems.mockResolvedValue([{ id: 'wki_1', title: 'Inbox item' }])
    service.getWorkIntakeReadiness.mockResolvedValue({
      status: 'READY',
      reason: null,
      totalItems: 1,
      openItems: 1,
      highestPriority: 'P2',
      cadence: 'weekly',
      prioritySummary: { P0: 0, P1: 0, P2: 1, P3: 0 },
      sourceTypeSummary: { idea: 1, user: 0, issue: 0, ops: 0, approval: 0 },
      statusSummary: { NEW: 1, ACCEPTED: 0, DEFERRED: 0, CONVERTED: 0 },
      blockers: [],
      nextStep: 'Work intake is launch-ready. Continue accepting, prioritizing, and converting items into execution.',
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/work-intake'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      items: [{ id: 'wki_1', title: 'Inbox item' }],
      readiness: {
        status: 'READY',
        reason: null,
        totalItems: 1,
        openItems: 1,
        highestPriority: 'P2',
        cadence: 'weekly',
        prioritySummary: { P0: 0, P1: 0, P2: 1, P3: 0 },
        sourceTypeSummary: { idea: 1, user: 0, issue: 0, ops: 0, approval: 0 },
        statusSummary: { NEW: 1, ACCEPTED: 0, DEFERRED: 0, CONVERTED: 0 },
        blockers: [],
        nextStep: 'Work intake is launch-ready. Continue accepting, prioritizing, and converting items into execution.',
      },
      snapshot: {
        status: 'READY',
        reason: null,
        totalItems: 1,
        openItems: 1,
        highestPriority: 'P2',
        cadence: 'weekly',
        prioritySummary: { P0: 0, P1: 0, P2: 1, P3: 0 },
        sourceTypeSummary: { idea: 1, user: 0, issue: 0, ops: 0, approval: 0 },
        statusSummary: { NEW: 1, ACCEPTED: 0, DEFERRED: 0, CONVERTED: 0 },
        blockers: [],
        nextStep: 'Work intake is launch-ready. Continue accepting, prioritizing, and converting items into execution.',
      },
    })
  })

  it('creates a work intake item', async () => {
    service.createWorkIntakeItem.mockResolvedValue({ id: 'wki_1', title: 'Queue item' })

    const response = await POST(
      jsonRequest(
        {
          title: ' Queue item ',
          description: 'From planning',
          sourceType: 'issue',
          priority: 'P1',
          cadence: 'daily',
          ownerId: 'owner-1',
          notes: 'Needs triage',
        },
        'POST',
      ),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createWorkIntakeItem).toHaveBeenCalledWith('prj_1', expect.objectContaining({
      title: ' Queue item ',
      sourceType: 'issue',
      priority: 'P1',
    }))
  })

  it('updates a work intake item', async () => {
    service.updateWorkIntakeItem.mockResolvedValue({ id: 'wki_1', title: 'Queue item', version: 2 })

    const response = await PATCH(
      jsonRequest(
        {
          id: 'wki_1',
          expectedVersion: 1,
          priority: 'P0',
          status: 'ACCEPTED',
        },
        'PATCH',
      ),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.updateWorkIntakeItem).toHaveBeenCalledWith(
      'wki_1',
      expect.objectContaining({
        expectedVersion: 1,
        priority: 'P0',
        status: 'ACCEPTED',
      }),
      'prj_1',
    )
  })
})
