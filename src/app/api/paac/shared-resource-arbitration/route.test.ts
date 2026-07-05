import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createSharedResourceReservation: vi.fn(),
  getSharedResourceArbitrationGraph: vi.fn(),
  releaseSharedResourceReservation: vi.fn(),
  renewSharedResourceReservation: vi.fn(),
}))

vi.mock('@/server/shared-resource-arbitration-service', () => service)

import { DELETE, GET, PATCH, POST } from './route'

beforeEach(() => {
  service.createSharedResourceReservation.mockReset()
  service.getSharedResourceArbitrationGraph.mockReset()
  service.releaseSharedResourceReservation.mockReset()
  service.renewSharedResourceReservation.mockReset()
})

describe('/api/paac/shared-resource-arbitration', () => {
  it('returns the arbitration graph', async () => {
    service.getSharedResourceArbitrationGraph.mockResolvedValue({
      reservations: [],
      summary: {
        total: 0,
        queued: 0,
        admitted: 0,
        released: 0,
        denied: 0,
        activeProjects: 0,
        byResourceType: { worktree: 0, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
        queueDepthByResourceType: { worktree: 0, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
      },
    })

    const response = await GET(new NextRequest('http://localhost/api/paac/shared-resource-arbitration'))
    const body = (await response.json()) as { summary: { total: number } }

    expect(response.status).toBe(200)
    expect(body.summary.total).toBe(0)
  })

  it('creates a shared resource reservation', async () => {
    service.createSharedResourceReservation.mockResolvedValue({
      id: 'srr_1',
      resourceType: 'worktree',
      status: 'admitted',
    })
    service.getSharedResourceArbitrationGraph.mockResolvedValue({
      reservations: [{ id: 'srr_1' }],
      summary: {
        total: 1,
        queued: 0,
        admitted: 1,
        released: 0,
        denied: 0,
        activeProjects: 1,
        byResourceType: { worktree: 1, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
        queueDepthByResourceType: { worktree: 0, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
      },
    })

    const response = await POST(
      new NextRequest('http://localhost/api/paac/shared-resource-arbitration', {
        method: 'POST',
        body: JSON.stringify({
          projectId: 'prj_1',
          scopeType: 'workflow',
          scopeKey: 'workflow-a',
          resourceType: 'worktree',
          resourceKey: 'repo-main',
          ownerId: 'run-a',
        }),
      }),
    )

    const body = (await response.json()) as { reservation: { id: string } }

    expect(response.status).toBe(201)
    expect(body.reservation.id).toBe('srr_1')
    expect(service.createSharedResourceReservation).toHaveBeenCalledWith(expect.objectContaining({
      projectId: 'prj_1',
      resourceType: 'worktree',
    }))
  })

  it('renews and releases reservations', async () => {
    service.renewSharedResourceReservation.mockResolvedValue({
      id: 'srr_1',
      resourceType: 'worktree',
      status: 'admitted',
    })
    service.releaseSharedResourceReservation.mockResolvedValue({
      id: 'srr_1',
      resourceType: 'worktree',
      status: 'released',
    })
    service.getSharedResourceArbitrationGraph.mockResolvedValue({
      reservations: [],
      summary: {
        total: 0,
        queued: 0,
        admitted: 0,
        released: 0,
        denied: 0,
        activeProjects: 0,
        byResourceType: { worktree: 0, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
        queueDepthByResourceType: { worktree: 0, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
      },
    })

    const renewResponse = await PATCH(
      new NextRequest('http://localhost/api/paac/shared-resource-arbitration', {
        method: 'PATCH',
        body: JSON.stringify({ id: 'srr_1', leaseMs: 120000, reason: 'extend' }),
      }),
    )
    const renewBody = (await renewResponse.json()) as { reservation: { id: string } }
    expect(renewResponse.status).toBe(200)
    expect(renewBody.reservation.id).toBe('srr_1')

    const releaseResponse = await DELETE(
      new NextRequest('http://localhost/api/paac/shared-resource-arbitration', {
        method: 'DELETE',
        body: JSON.stringify({ id: 'srr_1', reason: 'done' }),
      }),
    )
    const releaseBody = (await releaseResponse.json()) as { reservation: { status: string } }
    expect(releaseResponse.status).toBe(200)
    expect(releaseBody.reservation.status).toBe('released')
  })
})
